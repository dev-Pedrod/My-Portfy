package com.myportfy.social.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.api.request.FollowBatchRequest;
import com.myportfy.social.api.response.FollowBatchResponse;
import com.myportfy.social.domain.UserFollowedEvent;
import com.myportfy.social.infrastructure.FollowBatchRepository;
import com.myportfy.social.infrastructure.FollowBatchRepository.UserTarget;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seguir em lote (#791): aplica o estado desejado por pessoa
 * (seguindo ou não) num passe em conjunto, com desempate
 * anti-ressurreição pelo instante do cliente e notificação só do
 * líquido. É o serviço de aplicação único do seguir: os endpoints
 * unitários delegam a ele ({@link #applyDesired}), sem mudar o
 * contrato externo deles. Espelha o lote de reações (#787), em
 * lote separado — outra fila, outro endpoint, outro bucket.
 *
 * <p>Item descartado não derruba o lote: alvo inexistente ou
 * desativado, auto-seguir, bloqueio/silêncio, item vencido (24h),
 * instante inválido ou mais velho que o carimbo gravado voltam
 * marcados por item na resposta.</p>
 */
@Service
public class ApplyFollowBatch {

    static final int MAX_BATCH = 50;
    static final Duration MAX_AGE = Duration.ofHours(24);
    static final Duration MAX_CLOCK_SKEW = Duration.ofMinutes(5);

    static final String TARGET_NOT_FOUND = "TARGET_NOT_FOUND";
    static final String INTERACTION_NOT_ALLOWED = "INTERACTION_NOT_ALLOWED";
    static final String SELF_FOLLOW_NOT_ALLOWED = "SELF_FOLLOW_NOT_ALLOWED";
    static final String USER_INACTIVE = "USER_INACTIVE";
    static final String INVALID_ITEM = "INVALID_ITEM";
    static final String INVALID_TIMESTAMP = "INVALID_TIMESTAMP";
    static final String EXPIRED = "EXPIRED";
    static final String STALE = "STALE";

    private final ConfirmedUser confirmedUser;
    private final FollowBatchRepository batch;
    private final UserActivityService activities;
    private final ApplicationEventPublisher events;

    public ApplyFollowBatch(
            ConfirmedUser confirmedUser,
            FollowBatchRepository batch,
            UserActivityService activities,
            ApplicationEventPublisher events) {
        this.confirmedUser = confirmedUser;
        this.batch = batch;
        this.activities = activities;
        this.events = events;
    }

    /** Um desejo já resolvido: alvo interno, estado final (seguindo ou não) e o instante do ato. */
    public record DesiredFollow(long targetId, boolean following, Instant at) {}

    /** Resumo autoritativo de um alvo após a aplicação, no formato dos endpoints unitários. */
    public record FollowSummary(boolean following, long followerCount) {}

    private record ParsedItem(UUID publicId, boolean following, boolean timestampValid, Instant at) {}

    private record Outcome(boolean applied, String code, FollowSummary summary) {
        static Outcome discarded(String code) {
            return new Outcome(false, code, null);
        }
    }

    /**
     * O lote do cliente: valida, resolve os alvos, classifica os
     * descartes item a item e aplica os aceitos no passe em conjunto.
     */
    @Transactional
    public FollowBatchResponse apply(FollowBatchRequest request) {
        User user = confirmedUser.require();
        List<FollowBatchRequest.Item> raw = request == null || request.items() == null ? List.of() : request.items();
        if (raw.size() > MAX_BATCH) {
            throw new InteractionException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "FOLLOW_BATCH_INVALID",
                    "O lote de seguir aceita até " + MAX_BATCH + " itens.");
        }
        Instant now = Instant.now();
        // Um item por alvo: o de maior `at` vence (empate: o último
        // do pedido), na ordem da primeira ocorrência.
        Map<String, ParsedItem> deduped = new LinkedHashMap<>();
        Map<String, String> discardCodes = new LinkedHashMap<>();
        for (int i = 0; i < raw.size(); i++) {
            FollowBatchRequest.Item item = raw.get(i);
            ParsedItem parsed = parse(item, now);
            if (parsed == null) {
                String key = "invalid:" + i;
                deduped.put(key, new ParsedItem(item == null ? null : item.userId(), false, true, now));
                discardCodes.put(key, INVALID_ITEM);
                continue;
            }
            String key = "user:" + parsed.publicId();
            ParsedItem previous = deduped.get(key);
            if (previous == null || !parsed.at().isBefore(previous.at())) deduped.put(key, parsed);
        }

        Map<UUID, UserTarget> users = batch.findUsers(publicIds(deduped));
        List<Long> targetIds = users.values().stream().map(UserTarget::id).toList();
        Set<Long> blocked = batch.blockedAmong(user.getId(), targetIds);
        Set<Long> muted = batch.mutedByMe(user.getId(), targetIds);

        Map<String, DesiredFollow> candidates = new LinkedHashMap<>();
        Map<String, Long> targetIdByKey = new HashMap<>();
        for (Map.Entry<String, ParsedItem> entry : deduped.entrySet()) {
            String key = entry.getKey();
            ParsedItem item = entry.getValue();
            if (discardCodes.containsKey(key)) continue;
            if (!item.timestampValid()) {
                discardCodes.put(key, INVALID_TIMESTAMP);
                continue;
            }
            if (item.at().isBefore(now.minus(MAX_AGE))) {
                discardCodes.put(key, EXPIRED);
                continue;
            }
            UserTarget target = users.get(item.publicId());
            String code = classify(item, target, user.getId(), blocked, muted);
            if (code != null) {
                discardCodes.put(key, code);
                continue;
            }
            candidates.put(key, new DesiredFollow(target.id(), item.following(), item.at()));
            targetIdByKey.put(key, target.id());
        }

        Map<Long, Outcome> outcomes = applyAll(user.getId(), List.copyOf(candidates.values()), false);

        List<FollowBatchResponse.Item> results = new ArrayList<>();
        for (Map.Entry<String, ParsedItem> entry : deduped.entrySet()) {
            String key = entry.getKey();
            ParsedItem item = entry.getValue();
            String code = discardCodes.get(key);
            Outcome outcome = code == null ? outcomes.get(targetIdByKey.get(key)) : null;
            if (outcome != null && !outcome.applied()) code = outcome.code();
            if (code != null) {
                results.add(
                        new FollowBatchResponse.Item(item.publicId(), FollowBatchResponse.DISCARDED, code, null, null));
            } else {
                FollowSummary summary = outcome.summary();
                results.add(new FollowBatchResponse.Item(
                        item.publicId(),
                        FollowBatchResponse.APPLIED,
                        null,
                        summary.following(),
                        summary.followerCount()));
            }
        }
        return new FollowBatchResponse(results);
    }

    /**
     * Um desejo só, já validado por quem chama (auto-seguir e
     * bloqueio com os erros do contrato unitário): é o caminho dos
     * endpoints unitários, que delegam ao mesmo passe do lote.
     */
    @Transactional
    public FollowSummary applyDesired(User user, long targetId, boolean following, Instant at) {
        var outcomes = applyAll(user.getId(), List.of(new DesiredFollow(targetId, following, at)), true);
        return outcomes.get(targetId).summary();
    }

    /**
     * O passe: foto do estado atual e dos carimbos, diff em memória
     * (≤50 itens) e aplicação em conjunto — relações, atividades,
     * carimbos e eventos do líquido. Os contadores que a resposta
     * exibe são contagem sobre a relação já aplicada (não há coluna
     * desnormalizada de seguidores): aplicar só a transição líquida
     * é o que os mantém consistentes.
     */
    private Map<Long, Outcome> applyAll(long userId, List<DesiredFollow> items, boolean authoritative) {
        Map<Long, Outcome> outcomes = new HashMap<>();
        if (items.isEmpty()) return outcomes;
        Instant now = Instant.now();

        List<Long> targetIds = items.stream().map(DesiredFollow::targetId).toList();
        Set<Long> current = batch.followingAmong(userId, targetIds);
        Map<Long, Instant> stamps = batch.stamps(userId, targetIds);

        List<Long> inserts = new ArrayList<>();
        List<Long> deletes = new ArrayList<>();
        Map<Long, Instant> stampUpdates = new LinkedHashMap<>();
        List<DesiredFollow> applied = new ArrayList<>();
        for (DesiredFollow item : items) {
            boolean followingNow = current.contains(item.targetId());
            Instant stamp = stamps.get(item.targetId());
            boolean stale =
                    !authoritative && stamp != null && !item.at().isAfter(stamp) && item.following() != followingNow;
            if (stale) {
                outcomes.put(item.targetId(), Outcome.discarded(STALE));
                continue;
            }
            applied.add(item);
            if (item.following() && !followingNow) {
                inserts.add(item.targetId());
            } else if (!item.following() && followingNow) {
                deletes.add(item.targetId());
            }
            if (stamp == null || item.at().isAfter(stamp)) {
                stampUpdates.put(item.targetId(), item.at());
            }
        }

        batch.lockUsers(targetIds.stream().sorted().toList());
        batch.insertFollows(userId, inserts, now);
        batch.deleteFollows(userId, deletes);
        activities.followed(userId, inserts);
        activities.unfollowed(userId, deletes);
        batch.upsertStamps(userId, stampUpdates);

        // Notificação líquida: só a transição sem → seguindo que
        // sobreviveu ao lote publica o evento, um por alvo — seguir
        // e desseguir dentro da janela nunca existiu no servidor e
        // nunca notifica; desseguir não notifica.
        Set<Long> inserted = new HashSet<>(inserts);
        for (DesiredFollow item : applied) {
            if (inserted.contains(item.targetId())) {
                events.publishEvent(new UserFollowedEvent(userId, item.targetId()));
            }
        }

        Map<Long, Long> counts = batch.followerCounts(targetIds);
        for (DesiredFollow item : applied) {
            outcomes.put(
                    item.targetId(),
                    new Outcome(
                            true, null, new FollowSummary(item.following(), counts.getOrDefault(item.targetId(), 0L))));
        }
        return outcomes;
    }

    private ParsedItem parse(FollowBatchRequest.Item item, Instant now) {
        if (item == null || item.userId() == null || item.following() == null) return null;
        Long rawAt = item.at();
        boolean timestampValid =
                rawAt == null || (rawAt > 0 && rawAt <= now.toEpochMilli() + MAX_CLOCK_SKEW.toMillis());
        Instant at = rawAt == null || !timestampValid ? now : Instant.ofEpochMilli(rawAt);
        return new ParsedItem(item.userId(), item.following(), timestampValid, at);
    }

    private List<UUID> publicIds(Map<String, ParsedItem> deduped) {
        Set<UUID> ids = new HashSet<>();
        for (ParsedItem item : deduped.values()) {
            if (item != null && item.publicId() != null) ids.add(item.publicId());
        }
        return List.copyOf(ids);
    }

    /** Código de descarte do item, ou nulo quando ele pode ser aplicado. */
    private String classify(ParsedItem item, UserTarget target, long userId, Set<Long> blocked, Set<Long> muted) {
        if (target == null) return TARGET_NOT_FOUND;
        if (target.id() == userId) return SELF_FOLLOW_NOT_ALLOWED;
        if (target.disabled()) return USER_INACTIVE;
        // Desseguir nunca é barrado: bloqueio já removeu os follows
        // dos dois lados, e silêncio não desfaz follow — a trava é
        // só para passar a seguir.
        if (item.following() && (blocked.contains(target.id()) || muted.contains(target.id()))) {
            return INTERACTION_NOT_ALLOWED;
        }
        return null;
    }
}
