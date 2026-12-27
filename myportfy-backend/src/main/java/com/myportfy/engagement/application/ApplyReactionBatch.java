package com.myportfy.engagement.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.content.application.PostViewTracker;
import com.myportfy.engagement.api.request.ReactionBatchRequest;
import com.myportfy.engagement.api.response.ReactionBatchResponse;
import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.engagement.domain.ReactionEmoji;
import com.myportfy.engagement.domain.ReactionTarget;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.engagement.infrastructure.ReactionBatchRepository;
import com.myportfy.engagement.infrastructure.ReactionBatchRepository.CommentTarget;
import com.myportfy.engagement.infrastructure.ReactionBatchRepository.PostTarget;
import com.myportfy.engagement.infrastructure.ReactionBatchRepository.StampKey;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.UserActivityService;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reações em lote (#787): aplica o estado desejado por alvo (post ou
 * comentário) num passe em conjunto, com desempate anti-ressurreição
 * pelo instante do cliente e notificação só do líquido. É o serviço
 * de aplicação único das reações — desde a #789 é também o único
 * caminho de escrita (os endpoints unitários foram removidos).
 *
 * <p>Item descartado não derruba o lote: alvo inexistente/oculto,
 * bloqueio, tipo inválido, item vencido (24h) ou mais velho que o
 * carimbo gravado voltam marcados por item na resposta.</p>
 */
@Service
public class ApplyReactionBatch {

    static final int MAX_BATCH = 50;
    static final Duration MAX_AGE = Duration.ofHours(24);

    static final String TARGET_NOT_FOUND = "TARGET_NOT_FOUND";
    static final String INTERACTION_NOT_ALLOWED = "INTERACTION_NOT_ALLOWED";
    static final String INVALID_TARGET = "INVALID_TARGET";
    static final String INVALID_TYPE = "INVALID_REACTION_TYPE";
    static final String INVALID_ITEM = "INVALID_ITEM";
    static final String EXPIRED = "EXPIRED";
    static final String STALE = "STALE";

    private final ConfirmedUser confirmedUser;
    private final ReactionBatchRepository batch;
    private final PostReactionRepository postReactions;
    private final CommentReactionRepository commentReactions;
    private final PostViewTracker views;
    private final UserActivityService activities;
    private final ApplicationEventPublisher events;

    public ApplyReactionBatch(
            ConfirmedUser confirmedUser,
            ReactionBatchRepository batch,
            PostReactionRepository postReactions,
            CommentReactionRepository commentReactions,
            PostViewTracker views,
            UserActivityService activities,
            ApplicationEventPublisher events) {
        this.confirmedUser = confirmedUser;
        this.batch = batch;
        this.postReactions = postReactions;
        this.commentReactions = commentReactions;
        this.views = views;
        this.activities = activities;
        this.events = events;
    }

    /** Um desejo já resolvido: alvo interno, emoji final (nulo = sem reação) e o instante do ato. */
    public record DesiredReaction(
            ReactionTarget target, long targetId, long postAuthorId, ReactionEmoji desired, Instant at) {}

    /** Resumo autoritativo de um alvo após a aplicação. */
    public record AppliedSummary(int reactionCount, String myEmoji, List<ReactionSummary> summary) {}

    private record ParsedItem(
            ReactionTarget target,
            String rawTarget,
            UUID publicId,
            ReactionEmoji desired,
            boolean typeValid,
            Instant at) {}

    private record Outcome(boolean applied, String code, AppliedSummary summary) {
        static Outcome discarded(String code) {
            return new Outcome(false, code, null);
        }
    }

    private record Key(ReactionTarget target, long targetId) {}

    /**
     * O lote do cliente: valida, resolve os alvos, classifica os
     * descartes item a item e aplica os aceitos no passe em conjunto.
     */
    @Transactional
    public ReactionBatchResponse apply(ReactionBatchRequest request) {
        User user = confirmedUser.require();
        // Raiz ausente é divergência de contrato, não lote vazio:
        // falhar alto (422) em vez de descartar em silêncio (#814).
        if (request == null || request.items() == null) {
            throw new InteractionException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "REACTION_BATCH_INVALID",
                    "O lote de reações exige a lista de itens.");
        }
        List<ReactionBatchRequest.Item> raw = request.items();
        if (raw.size() > MAX_BATCH) {
            throw new InteractionException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "REACTION_BATCH_INVALID",
                    "O lote de reações aceita até " + MAX_BATCH + " itens.");
        }
        Instant now = Instant.now();
        // Um item por alvo: o de maior `at` vence (empate: o último
        // do pedido), na ordem da primeira ocorrência.
        Map<String, ParsedItem> deduped = new LinkedHashMap<>();
        Map<String, String> discardCodes = new LinkedHashMap<>();
        for (int i = 0; i < raw.size(); i++) {
            ReactionBatchRequest.Item item = raw.get(i);
            ParsedItem parsed = parse(item, now);
            if (parsed == null) {
                String key = "invalid:" + i;
                deduped.put(
                        key,
                        new ParsedItem(
                                null,
                                item == null ? null : item.target(),
                                item == null ? null : item.id(),
                                null,
                                true,
                                now));
                discardCodes.put(
                        key,
                        item != null && item.id() != null && item.target() != null ? INVALID_TARGET : INVALID_ITEM);
                continue;
            }
            String key = parsed.target() + ":" + parsed.publicId();
            ParsedItem previous = deduped.get(key);
            if (previous == null || !parsed.at().isBefore(previous.at())) deduped.put(key, parsed);
        }

        Map<UUID, PostTarget> posts = batch.findPosts(publicIds(deduped, ReactionTarget.POST));
        Map<UUID, CommentTarget> comments = batch.findComments(publicIds(deduped, ReactionTarget.COMMENT));
        Set<Long> blocked = batch.blockedAmong(user.getId(), authorIds(deduped, posts, comments));

        Map<String, DesiredReaction> candidates = new LinkedHashMap<>();
        for (Map.Entry<String, ParsedItem> entry : deduped.entrySet()) {
            String key = entry.getKey();
            ParsedItem item = entry.getValue();
            if (item.target() == null || discardCodes.containsKey(key)) continue;
            if (!item.typeValid()) {
                discardCodes.put(key, INVALID_TYPE);
                continue;
            }
            if (item.at().isBefore(now.minus(MAX_AGE))) {
                discardCodes.put(key, EXPIRED);
                continue;
            }
            String code = classify(item, user.getId(), posts, comments, blocked);
            if (code != null) {
                discardCodes.put(key, code);
                continue;
            }
            candidates.put(key, desired(item, posts, comments));
        }

        Map<Key, Outcome> outcomes = applyAll(user.getId(), List.copyOf(candidates.values()));
        Map<String, Key> keyByItem = new HashMap<>();
        candidates.forEach((key, desired) -> keyByItem.put(key, new Key(desired.target(), desired.targetId())));

        List<ReactionBatchResponse.Item> results = new ArrayList<>();
        for (Map.Entry<String, ParsedItem> entry : deduped.entrySet()) {
            String key = entry.getKey();
            ParsedItem item = entry.getValue();
            String target =
                    item.target() == null ? item.rawTarget() : item.target().name();
            UUID publicId = item.publicId();
            String code = discardCodes.get(key);
            Outcome outcome = code == null ? outcomes.get(keyByItem.get(key)) : null;
            if (outcome != null && !outcome.applied()) code = outcome.code();
            if (code != null) {
                results.add(new ReactionBatchResponse.Item(
                        target, publicId, ReactionBatchResponse.DISCARDED, code, null, null, null, null));
            } else {
                AppliedSummary summary = outcome.summary();
                results.add(new ReactionBatchResponse.Item(
                        target,
                        publicId,
                        ReactionBatchResponse.APPLIED,
                        null,
                        summary.reactionCount(),
                        summary.myEmoji() != null,
                        summary.myEmoji(),
                        summary.summary()));
            }
        }
        return new ReactionBatchResponse(results);
    }

    /**
     * O passe: foto do estado atual e dos carimbos, diff em memória
     * (≤50 itens) e aplicação em conjunto — contadores, escada,
     * flags, atividades, carimbos e eventos do líquido.
     */
    private Map<Key, Outcome> applyAll(long userId, List<DesiredReaction> items) {
        Map<Key, Outcome> outcomes = new HashMap<>();
        if (items.isEmpty()) return outcomes;
        Instant now = Instant.now();

        List<Long> postIds = items.stream()
                .filter(i -> i.target() == ReactionTarget.POST)
                .map(DesiredReaction::targetId)
                .toList();
        List<Long> commentIds = items.stream()
                .filter(i -> i.target() == ReactionTarget.COMMENT)
                .map(DesiredReaction::targetId)
                .toList();
        // As travas dos alvos vêm ANTES do snapshot (#815): dois lotes
        // concorrentes da mesma conta sobre o mesmo alvo se serializam
        // na linha do post/comentário, e quem espera relê o estado já
        // gravado pelo outro — sem trava primeiro, os dois calculavam
        // o mesmo diff e o contador somava duas vezes por uma linha só.
        batch.lockPosts(postIds);
        batch.lockComments(commentIds);
        Map<Long, String> myPosts = myReactions(ReactionTarget.POST, userId, postIds);
        Map<Long, String> myComments = myReactions(ReactionTarget.COMMENT, userId, commentIds);
        Map<StampKey, Instant> stamps = batch.stamps(userId, postIds, commentIds);

        Map<Long, ReactionEmoji> postInserts = new LinkedHashMap<>();
        Map<Long, ReactionEmoji> postChanges = new LinkedHashMap<>();
        List<Long> postDeletes = new ArrayList<>();
        Map<Long, ReactionEmoji> commentInserts = new LinkedHashMap<>();
        Map<Long, ReactionEmoji> commentChanges = new LinkedHashMap<>();
        List<Long> commentDeletes = new ArrayList<>();
        List<Long> newPostIds = new ArrayList<>();
        List<Long> removedPostIds = new ArrayList<>();
        List<Long> newCommentIds = new ArrayList<>();
        List<Long> removedCommentIds = new ArrayList<>();
        Map<Long, Instant> postStamps = new LinkedHashMap<>();
        Map<Long, Instant> commentStamps = new LinkedHashMap<>();
        List<DesiredReaction> applied = new ArrayList<>();

        for (DesiredReaction item : items) {
            Key key = new Key(item.target(), item.targetId());
            String current = (item.target() == ReactionTarget.POST ? myPosts : myComments).get(item.targetId());
            String desired = item.desired() == null ? null : item.desired().value();
            Instant stamp = stamps.get(new StampKey(item.target(), item.targetId()));
            boolean stale = stamp != null && !item.at().isAfter(stamp) && !Objects.equals(desired, current);
            if (stale) {
                outcomes.put(key, Outcome.discarded(STALE));
                continue;
            }
            applied.add(item);
            boolean isPost = item.target() == ReactionTarget.POST;
            if (current == null && item.desired() != null) {
                (isPost ? postInserts : commentInserts).put(item.targetId(), item.desired());
                (isPost ? newPostIds : newCommentIds).add(item.targetId());
            } else if (current != null && item.desired() == null) {
                (isPost ? postDeletes : commentDeletes).add(item.targetId());
                (isPost ? removedPostIds : removedCommentIds).add(item.targetId());
            } else if (current != null && !current.equals(desired)) {
                (isPost ? postChanges : commentChanges).put(item.targetId(), item.desired());
            }
            if (stamp == null || item.at().isAfter(stamp)) {
                (isPost ? postStamps : commentStamps).put(item.targetId(), item.at());
            }
        }

        batch.insertPostReactions(userId, postInserts, now);
        batch.changePostReactionEmojis(userId, postChanges);
        batch.deletePostReactions(userId, postDeletes);
        batch.addPostReactionCounts(newPostIds, 1);
        batch.addPostReactionCounts(removedPostIds, -1);
        batch.insertCommentReactions(userId, commentInserts, now);
        batch.changeCommentReactionEmojis(userId, commentChanges);
        batch.deleteCommentReactions(userId, commentDeletes);
        batch.addCommentReactionCounts(newCommentIds, 1);
        batch.addCommentReactionCounts(removedCommentIds, -1);

        List<Long> transitionedPostIds = new ArrayList<>(newPostIds);
        transitionedPostIds.addAll(removedPostIds);
        views.applyReactionStates(userId, transitionedPostIds, newPostIds, removedPostIds);
        activities.reacted(userId, newPostIds);
        activities.unreacted(userId, removedPostIds);
        batch.upsertStamps(userId, ReactionTarget.POST, postStamps);
        batch.upsertStamps(userId, ReactionTarget.COMMENT, commentStamps);

        // Notificação líquida: só a transição sem → com que sobreviveu
        // ao lote, uma por (autor, ator, post) — reagir e desfazer na
        // janela nunca notifica; troca e remoção não notificam.
        Set<Long> newPostIdSet = new HashSet<>(newPostIds);
        for (DesiredReaction item : applied) {
            if (item.target() == ReactionTarget.POST && newPostIdSet.contains(item.targetId())) {
                events.publishEvent(new PostReactedEvent(
                        item.targetId(),
                        userId,
                        item.postAuthorId(),
                        item.desired().value(),
                        now));
            }
        }

        Map<Long, Integer> postCounts = batch.postCounts(postIds);
        Map<Long, Integer> commentCounts = batch.commentCounts(commentIds);
        Map<Long, List<ReactionSummary>> postSummary = batch.postSummary(postIds);
        Map<Long, List<ReactionSummary>> commentSummary = batch.commentSummary(commentIds);
        for (DesiredReaction item : applied) {
            boolean isPost = item.target() == ReactionTarget.POST;
            int count = (isPost ? postCounts : commentCounts).getOrDefault(item.targetId(), 0);
            List<ReactionSummary> summary =
                    (isPost ? postSummary : commentSummary).getOrDefault(item.targetId(), List.of());
            outcomes.put(
                    new Key(item.target(), item.targetId()),
                    new Outcome(
                            true,
                            null,
                            new AppliedSummary(
                                    count,
                                    item.desired() == null
                                            ? null
                                            : item.desired().value(),
                                    summary)));
        }
        return outcomes;
    }

    private Map<Long, String> myReactions(ReactionTarget target, long userId, List<Long> targetIds) {
        Map<Long, String> mine = new HashMap<>();
        if (targetIds.isEmpty()) return mine;
        List<Object[]> rows = target == ReactionTarget.POST
                ? postReactions.findMyReactions(userId, targetIds)
                : commentReactions.findMyReactions(userId, targetIds);
        for (Object[] row : rows) mine.put(((Number) row[0]).longValue(), (String) row[1]);
        return mine;
    }

    private ParsedItem parse(ReactionBatchRequest.Item item, Instant now) {
        if (item == null || item.id() == null || item.target() == null) return null;
        ReactionTarget target;
        try {
            target = ReactionTarget.valueOf(item.target().trim().toUpperCase());
        } catch (IllegalArgumentException invalid) {
            return null;
        }
        ReactionEmoji desired = null;
        boolean typeValid = true;
        if (item.type() != null) {
            // O tipo agora é o próprio emoji (#855): a validação é a
            // do ReactionEmoji (1 grafema RGI, canonizado com VS16).
            // Nome de enum antigo ("LIKE") não é grafema emoji e cai
            // como inválido, sem compatibilidade dupla.
            Optional<ReactionEmoji> parsed = ReactionEmoji.tryParse(item.type());
            if (parsed.isPresent()) {
                desired = parsed.get();
            } else {
                typeValid = false;
            }
        }
        Instant at = item.at() == null ? now : Instant.ofEpochMilli(item.at());
        return new ParsedItem(target, item.target(), item.id(), desired, typeValid, at);
    }

    private List<UUID> publicIds(Map<String, ParsedItem> deduped, ReactionTarget target) {
        Set<UUID> ids = new HashSet<>();
        for (ParsedItem item : deduped.values()) {
            if (item != null && item.target() == target) ids.add(item.publicId());
        }
        return List.copyOf(ids);
    }

    private Set<Long> authorIds(
            Map<String, ParsedItem> deduped, Map<UUID, PostTarget> posts, Map<UUID, CommentTarget> comments) {
        Set<Long> authors = new HashSet<>();
        for (ParsedItem item : deduped.values()) {
            if (item == null) continue;
            if (item.target() == ReactionTarget.POST) {
                PostTarget post = posts.get(item.publicId());
                if (post != null) authors.add(post.authorId());
            } else {
                CommentTarget comment = comments.get(item.publicId());
                if (comment != null) {
                    authors.add(comment.authorId());
                    authors.add(comment.postAuthorId());
                }
            }
        }
        return authors;
    }

    /** Código de descarte do item, ou nulo quando ele pode ser aplicado. */
    private String classify(
            ParsedItem item,
            long userId,
            Map<UUID, PostTarget> posts,
            Map<UUID, CommentTarget> comments,
            Set<Long> blocked) {
        if (item.target() == ReactionTarget.POST) {
            PostTarget post = posts.get(item.publicId());
            if (post == null) return TARGET_NOT_FOUND;
            if (post.hiddenAt() != null && post.authorId() != userId) return TARGET_NOT_FOUND;
            if (post.authorId() != userId && blocked.contains(post.authorId())) return INTERACTION_NOT_ALLOWED;
            return null;
        }
        CommentTarget comment = comments.get(item.publicId());
        if (comment == null) return TARGET_NOT_FOUND;
        if (comment.deletedAt() != null) return TARGET_NOT_FOUND;
        if (comment.hiddenAt() != null && comment.authorId() != userId) return TARGET_NOT_FOUND;
        if (comment.postHiddenAt() != null && comment.postAuthorId() != userId) return TARGET_NOT_FOUND;
        if ((comment.authorId() != userId && blocked.contains(comment.authorId()))
                || (comment.postAuthorId() != userId && blocked.contains(comment.postAuthorId()))) {
            return INTERACTION_NOT_ALLOWED;
        }
        return null;
    }

    private DesiredReaction desired(ParsedItem item, Map<UUID, PostTarget> posts, Map<UUID, CommentTarget> comments) {
        if (item.target() == ReactionTarget.POST) {
            PostTarget post = posts.get(item.publicId());
            return new DesiredReaction(ReactionTarget.POST, post.id(), post.authorId(), item.desired(), item.at());
        }
        CommentTarget comment = comments.get(item.publicId());
        return new DesiredReaction(
                ReactionTarget.COMMENT, comment.id(), comment.postAuthorId(), item.desired(), item.at());
    }
}
