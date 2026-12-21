package com.myportfy.identity.application;

import com.myportfy.content.api.PostGetDto;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.api.UserProfileDtos.ActivityDto;
import com.myportfy.identity.api.UserProfileDtos.ActivityPage;
import com.myportfy.identity.api.UserProfileDtos.ProfilePostPage;
import com.myportfy.identity.api.UserProfileDtos.UserProfileDto;
import com.myportfy.identity.infrastructure.UserProfileRepository;
import com.myportfy.shared.domain.InteractionException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * Perfil público social: cabeçalho + 5 posts recentes (2 queries),
 * lista completa de posts keyset (1 query) e interações keyset
 * (1 query). Leitura pública; privacidade e bloqueio resolvidos na
 * query, não só na tela.
 *
 * <p>Complexidade: O(size) por página, memória O(size).</p>
 */
@Service
public class UserProfileService {

    private static final int RECENT_POSTS = 5;
    private static final LocalDateTime FIRST_POST_AT =
            LocalDateTime.of(9999, 12, 31, 23, 59, 59);
    private static final Instant FIRST_ACTIVITY_AT =
            Instant.parse("9999-12-31T23:59:59Z");

    private final CurrentUserProvider currentUser;
    private final UserProfileRepository profiles;

    public UserProfileService(CurrentUserProvider currentUser,
                              UserProfileRepository profiles) {
        this.currentUser = currentUser;
        this.profiles = profiles;
    }

    @Transactional(readOnly = true)
    public UserProfileDto profile(String username) {
        String name = validUsername(username);
        long viewer = viewerId();
        UserProfileRepository.ProfileHeader header = profiles
                .header(name, viewer)
                .orElseThrow(() -> InteractionException.notFound(
                        "USER_NOT_FOUND", "Usuário não encontrado."));
        List<PostGetDto> recent = List.of();
        boolean hasMore = false;
        if (header.postsVisible()) {
            List<PostGetDto> rows = profiles.posts(
                    name, viewer, FIRST_POST_AT, Long.MAX_VALUE,
                    RECENT_POSTS + 1).items();
            hasMore = rows.size() > RECENT_POSTS;
            recent = hasMore
                    ? new ArrayList<>(rows.subList(0, RECENT_POSTS)) : rows;
        }
        return new UserProfileDto(
                header.id(), header.username(), header.fullName(),
                header.profilePictureURL(), header.gender(),
                header.headline(), header.followerCount(),
                header.followingCount(), header.postCount(),
                header.followedByMe(), header.mutedByMe(),
                header.blockedByMe(), header.postsVisible(),
                header.showInteractions(), header.id() == viewer,
                header.username(), recent, hasMore);
    }

    @Transactional(readOnly = true)
    public ProfilePostPage posts(String username, String cursorRaw,
                                 Integer sizeRaw) {
        String name = validUsername(username);
        int size = clampSize(sizeRaw);
        PostCursor cursor = PostCursor.decode(cursorRaw);
        UserProfileRepository.PostList result = profiles.posts(
                name, viewerId(),
                cursor == null ? FIRST_POST_AT : cursor.at(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1);
        if (!result.userExists()) {
            throw InteractionException.notFound(
                    "USER_NOT_FOUND", "Usuário não encontrado.");
        }
        List<PostGetDto> rows = result.items();
        boolean hasNext = rows.size() > size;
        List<PostGetDto> items = hasNext
                ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !items.isEmpty()
                ? PostCursor.encode(items.get(items.size() - 1)) : null;
        return new ProfilePostPage(items, nextCursor);
    }

    @Transactional(readOnly = true)
    public ActivityPage activity(String username, String cursorRaw,
                                 Integer sizeRaw) {
        String name = validUsername(username);
        int size = clampSize(sizeRaw);
        ActivityCursor cursor = ActivityCursor.decode(cursorRaw);
        UserProfileRepository.ActivityList result = profiles.activity(
                name, viewerId(),
                cursor == null ? FIRST_ACTIVITY_AT : cursor.at(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1);
        if (!result.userExists()) {
            throw InteractionException.notFound(
                    "USER_NOT_FOUND", "Usuário não encontrado.");
        }
        List<ActivityDto> rows = result.items();
        boolean hasNext = rows.size() > size;
        List<ActivityDto> items = hasNext
                ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !items.isEmpty()
                ? ActivityCursor.encode(items.get(items.size() - 1)) : null;
        return new ActivityPage(items, nextCursor);
    }

    private String validUsername(String username) {
        if (username == null || username.isBlank()
                || username.length() > 64) {
            throw InteractionException.notFound(
                    "USER_NOT_FOUND", "Usuário não encontrado.");
        }
        return username.trim();
    }

    private long viewerId() {
        Long id = currentUser.id();
        return id == null ? -1L : id;
    }

    private int clampSize(Integer sizeRaw) {
        return sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
    }

    /** Cursor opaco (created_at com precisão total, id), como no feed. */
    private record PostCursor(LocalDateTime at, long id) {
        static String encode(PostGetDto last) {
            String raw = last.getCreatedAt() + "|" + last.getId();
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static PostCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        Base64.getUrlDecoder().decode(raw),
                        StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new PostCursor(
                        LocalDateTime.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable(
                        "INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }

    private record ActivityCursor(Instant at, long id) {
        static String encode(ActivityDto last) {
            String raw = last.createdAt() + "|" + last.id();
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static ActivityCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        Base64.getUrlDecoder().decode(raw),
                        StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new ActivityCursor(
                        Instant.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable(
                        "INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
