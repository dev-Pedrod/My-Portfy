package com.myportfy.social.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.api.request.MuteRequest.MuteDuration;
import com.myportfy.social.api.response.BlockMuteResponses.BlockMutePage;
import com.myportfy.social.api.response.BlockMuteResponses.BlockMuteUserResponse;
import com.myportfy.social.api.response.BlockMuteResponses.BlockState;
import com.myportfy.social.api.response.BlockMuteResponses.MuteState;
import com.myportfy.social.infrastructure.BlockMuteRepository;
import com.myportfy.social.infrastructure.FollowRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bloquear e silenciar.
 *
 * <p>Silenciar é unilateral e invisível: some do feed/busca/
 * notificações de quem silenciou, não desfaz follow e o silenciado
 * não é avisado. Bloquear é bilateral: remove os follows dos dois
 * lados na mesma transação e corta interação pela API (seguir,
 * comentar, reagir), mas o portfólio público continua visível.
 * Desbloquear não restaura follow.</p>
 *
 * <p>Ameaça: assédio repetido e spam de notificação contra a vítima;
 * e o inverso, usar bloqueio/silêncio para sondar o estado alheio —
 * por isso a API só expõe o estado de quem olha, nunca o inverso, e
 * a rejeição de interação é genérica. O dono vem sempre da sessão
 * (JWT), nunca do corpo/URL: sem IDOR. Escrita exige login (bloquear
 * é proteção, não depende de e-mail confirmado) e entra no rate
 * limit por conta.</p>
 *
 * <p>Complexidade: escrita O(1) indexada; listas O(size) keyset;
 * memória O(size).</p>
 */
@Service
public class BlockMuteService {

    private final CurrentUserProvider currentUser;
    private final FollowRepository follows;
    private final BlockMuteRepository blockMutes;
    private final UserActivityService activities;
    private final DistributedCache cache;

    public BlockMuteService(
            CurrentUserProvider currentUser,
            FollowRepository follows,
            BlockMuteRepository blockMutes,
            UserActivityService activities,
            DistributedCache cache) {
        this.currentUser = currentUser;
        this.follows = follows;
        this.blockMutes = blockMutes;
        this.activities = activities;
        this.cache = cache;
    }

    /** Silenciar é idempotente; repetir renova a duração escolhida. */
    @Transactional
    public MuteState mute(String username, MuteDuration duration) {
        long me = meId();
        long targetId = targetId(username);
        if (targetId == me) {
            throw InteractionException.unprocessable("CANNOT_MUTE_SELF", "Você não pode silenciar a si mesmo.");
        }
        Instant now = Instant.now();
        Instant expiresAt =
                duration == null || duration.days() == null ? null : now.plus(duration.days(), ChronoUnit.DAYS);
        blockMutes.upsertMute(me, targetId, now, expiresAt);
        evictUnread(me);
        return new MuteState(username, true, expiresAt);
    }

    /** Dessilenciar é idempotente e não avisa o outro lado. */
    @Transactional
    public MuteState unmute(String username) {
        long me = meId();
        long targetId = targetId(username);
        blockMutes.deleteMute(me, targetId);
        evictUnread(me);
        return new MuteState(username, false, null);
    }

    /** Bloquear é idempotente e remove os follows dos dois lados. */
    @Transactional
    public BlockState block(String username) {
        long me = meId();
        long targetId = targetId(username);
        if (targetId == me) {
            throw InteractionException.unprocessable("CANNOT_BLOCK_SELF", "Você não pode bloquear a si mesmo.");
        }
        blockMutes.insertBlock(me, targetId, Instant.now());
        activities.followsRemovedBothWays(me, targetId);
        evictUnread(me);
        evictUnread(targetId);
        return new BlockState(username, true);
    }

    /** Desbloquear é idempotente e não restaura follow nem histórico. */
    @Transactional
    public BlockState unblock(String username) {
        long me = meId();
        long targetId = targetId(username);
        blockMutes.deleteBlock(me, targetId);
        evictUnread(me);
        evictUnread(targetId);
        return new BlockState(username, false);
    }

    @Transactional(readOnly = true)
    public BlockMutePage muted(String cursorRaw, Integer sizeRaw) {
        long me = meId();
        return page(cursorRaw, sizeRaw, (cursor, limit) -> blockMutes.muted(me, cursor.at(), cursor.id(), limit));
    }

    @Transactional(readOnly = true)
    public BlockMutePage blocked(String cursorRaw, Integer sizeRaw) {
        long me = meId();
        return page(cursorRaw, sizeRaw, (cursor, limit) -> blockMutes.blocked(me, cursor.at(), cursor.id(), limit));
    }

    /** Há bloqueio em qualquer direção entre os dois (leitura: não lança). */
    @Transactional(readOnly = true)
    public boolean isBlockedEitherWay(long userId, long otherId) {
        return userId != otherId && blockMutes.blockExistsEitherWay(userId, otherId);
    }

    /**
     * Rejeita interação (seguir/comentar/reagir) quando há bloqueio
     * em qualquer direção. Mensagem genérica: não anuncia quem
     * bloqueou quem.
     */
    @Transactional(readOnly = true)
    public void requireInteractionAllowed(long userId, long otherId) {
        if (userId == otherId) {
            return;
        }
        if (blockMutes.blockExistsEitherWay(userId, otherId)) {
            throw InteractionException.forbidden(
                    "INTERACTION_NOT_ALLOWED", "Você não pode interagir com este usuário.");
        }
    }

    private long meId() {
        Long id = currentUser.id();
        if (id == null) {
            throw new InteractionException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado.");
        }
        return id;
    }

    private void evictUnread(long userId) {
        // A lista de notificações filtra silenciado/bloqueado; o
        // contador em cache precisa acompanhar na hora.
        cache.evict("notification:unread:" + userId);
    }

    private long targetId(String username) {
        if (username == null || username.isBlank() || username.length() > 64) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
        }
        return follows.findActiveUserId(username.trim())
                .orElseThrow(() -> InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado."));
    }

    private interface PageQuery {
        List<BlockMuteUserResponse> run(BlockMuteCursor cursor, int limit);
    }

    private BlockMutePage page(String cursorRaw, Integer sizeRaw, PageQuery query) {
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        List<BlockMuteUserResponse> rows = query.run(BlockMuteCursor.decode(cursorRaw), size + 1);
        boolean hasNext = rows.size() > size;
        List<BlockMuteUserResponse> items = hasNext ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !items.isEmpty() ? BlockMuteCursor.encode(items.get(items.size() - 1)) : null;
        return new BlockMutePage(items, nextCursor);
    }

    /** Cursor opaco (since com precisão total, id), como no follow. */
    private record BlockMuteCursor(Instant at, long id) {
        static final BlockMuteCursor FIRST = new BlockMuteCursor(Instant.parse("9999-12-31T23:59:59Z"), Long.MAX_VALUE);

        static String encode(BlockMuteUserResponse last) {
            String raw = last.since() + "|" + last.id();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static BlockMuteCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return FIRST;
            }
            try {
                String decoded = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new BlockMuteCursor(
                        Instant.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
