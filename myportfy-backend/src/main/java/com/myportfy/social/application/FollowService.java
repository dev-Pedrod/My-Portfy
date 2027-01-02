package com.myportfy.social.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.api.response.FollowResponses.FollowPage;
import com.myportfy.social.api.response.FollowResponses.FollowUserResponse;
import com.myportfy.social.infrastructure.FollowRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Listas de seguidores/seguindo (seguir/desseguir é só pelo lote,
 * {@code ApplyFollowBatch} — os endpoints unitários saíram na
 * #793).
 *
 * <p>Complexidade: listas O(size) com keyset; memória O(size).</p>
 */
@Service
public class FollowService {

    private final CurrentUserProvider currentUser;
    private final FollowRepository follows;

    public FollowService(CurrentUserProvider currentUser, FollowRepository follows) {
        this.currentUser = currentUser;
        this.follows = follows;
    }

    @Transactional(readOnly = true)
    public FollowPage followers(String username, String cursorRaw, Integer sizeRaw) {
        return page(
                username,
                cursorRaw,
                sizeRaw,
                (cursor, limit) -> follows.followers(username, viewerId(), cursor.at(), cursor.id(), limit));
    }

    @Transactional(readOnly = true)
    public FollowPage following(String username, String cursorRaw, Integer sizeRaw) {
        return page(
                username,
                cursorRaw,
                sizeRaw,
                (cursor, limit) -> follows.following(username, viewerId(), cursor.at(), cursor.id(), limit));
    }

    private long viewerId() {
        Long id = currentUser.id();
        return id == null ? -1L : id;
    }

    private interface PageQuery {
        FollowRepository.FollowList run(FollowCursor cursor, int limit);
    }

    private FollowPage page(String username, String cursorRaw, Integer sizeRaw, PageQuery query) {
        if (username == null || username.isBlank() || username.length() > 64) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
        }
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        FollowRepository.FollowList result = query.run(FollowCursor.decode(cursorRaw), size + 1);
        if (!result.userExists()) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
        }
        List<FollowUserResponse> rows = result.items();
        boolean hasNext = rows.size() > size;
        List<FollowUserResponse> items = hasNext ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !items.isEmpty() ? FollowCursor.encode(items.get(items.size() - 1)) : null;
        return new FollowPage(items, nextCursor);
    }

    /**
     * Cursor opaco (followedAt com precisão total, id): o Cursor
     * genérico usa epochMilli e pularia follows do mesmo
     * milissegundo, como no feed.
     */
    private record FollowCursor(Instant at, long id) {
        static final FollowCursor FIRST = new FollowCursor(Instant.parse("9999-12-31T23:59:59Z"), Long.MAX_VALUE);

        static String encode(FollowUserResponse last) {
            String raw = last.followedAt() + "|" + last.id();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static FollowCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return FIRST;
            }
            try {
                String decoded = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new FollowCursor(
                        Instant.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
