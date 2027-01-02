package com.myportfy.social.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.api.response.UserProfileResponses.ActivityPage;
import com.myportfy.social.api.response.UserProfileResponses.ActivityResponse;
import com.myportfy.social.api.response.UserProfileResponses.ProfilePostPage;
import com.myportfy.social.api.response.UserProfileResponses.UserProfileResponse;
import com.myportfy.social.infrastructure.ProfileActivityRepository;
import com.myportfy.social.infrastructure.UserProfileRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    private static final int RECENT_POSTS = 1;
    private static final LocalDateTime FIRST_POST_AT = LocalDateTime.of(9999, 12, 31, 23, 59, 59);
    private static final Instant FIRST_ACTIVITY_AT = Instant.parse("9999-12-31T23:59:59Z");

    private final CurrentUserProvider currentUser;
    private final UserProfileRepository profiles;
    private final ProfileActivityRepository activities;

    public UserProfileService(
            CurrentUserProvider currentUser, UserProfileRepository profiles, ProfileActivityRepository activities) {
        this.currentUser = currentUser;
        this.profiles = profiles;
        this.activities = activities;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse profile(String username) {
        String name = validUsername(username);
        long viewer = viewerId();
        UserProfileRepository.ProfileHeader header = profiles.header(name, viewer)
                .orElseThrow(() -> InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado."));
        List<PostResponse> recent = List.of();
        boolean hasMore = false;
        if (header.postsVisible()) {
            List<PostResponse> rows = profiles.posts(name, viewer, FIRST_POST_AT, Long.MAX_VALUE, RECENT_POSTS + 1)
                    .items();
            hasMore = rows.size() > RECENT_POSTS;
            recent = hasMore ? new ArrayList<>(rows.subList(0, RECENT_POSTS)) : rows;
        }
        return new UserProfileResponse(
                header.publicId(),
                header.username(),
                header.fullName(),
                header.profilePictureURL(),
                header.gender(),
                header.avatarChoice(),
                header.headline(),
                header.followerCount(),
                header.followingCount(),
                header.postCount(),
                header.followedByMe(),
                header.mutedByMe(),
                header.blockedByMe(),
                header.postsVisible(),
                header.showInteractions(),
                header.id() == viewer,
                header.username(),
                recent,
                hasMore);
    }

    @Transactional(readOnly = true)
    public ProfilePostPage posts(String username, String cursorRaw, Integer sizeRaw) {
        String name = validUsername(username);
        int size = clampSize(sizeRaw);
        PostCursor cursor = PostCursor.decode(cursorRaw);
        UserProfileRepository.PostList result = profiles.posts(
                name,
                viewerId(),
                cursor == null ? FIRST_POST_AT : cursor.at(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1);
        if (!result.userExists()) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
        }
        List<PostResponse> rows = result.items();
        boolean hasNext = rows.size() > size;
        List<PostResponse> items = hasNext ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !items.isEmpty() ? PostCursor.encode(items.get(items.size() - 1)) : null;
        return new ProfilePostPage(items, nextCursor);
    }

    @Transactional(readOnly = true)
    public ActivityPage activity(String username, String cursorRaw, Integer sizeRaw) {
        String name = validUsername(username);
        int size = clampSize(sizeRaw);
        ActivityCursor cursor = ActivityCursor.decode(cursorRaw);
        ProfileActivityRepository.ActivityList result = activities.activity(
                name,
                viewerId(),
                cursor == null ? FIRST_ACTIVITY_AT : cursor.at(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1);
        if (!result.userExists()) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
        }
        List<ProfileActivityRepository.ActivityRow> rows = result.items();
        boolean hasNext = rows.size() > size;
        List<ProfileActivityRepository.ActivityRow> page = hasNext ? new ArrayList<>(rows.subList(0, size)) : rows;
        // O post interagido vai junto da interação em 1 query de lote,
        // para o front renderizar o componente normal de post sem
        // requisição por item.
        java.util.Set<Long> postIds = new java.util.LinkedHashSet<>();
        for (ProfileActivityRepository.ActivityRow row : page) {
            if (row.postId() != null) {
                postIds.add(row.postId());
            }
        }
        java.util.Map<Long, PostResponse> postsById =
                postIds.isEmpty() ? java.util.Map.of() : profiles.postsByIds(postIds, viewerId());
        List<ActivityResponse> items = page.stream()
                .map(row ->
                        row.postId() == null ? row.response() : row.response().withPost(postsById.get(row.postId())))
                .toList();
        String nextCursor = hasNext && !page.isEmpty() ? ActivityCursor.encode(page.get(page.size() - 1)) : null;
        return new ActivityPage(items, nextCursor);
    }

    private String validUsername(String username) {
        if (username == null || username.isBlank() || username.length() > 64) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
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
        static String encode(PostResponse last) {
            String raw = last.getCreatedAt() + "|" + last.getId();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static PostCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new PostCursor(
                        LocalDateTime.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }

    private record ActivityCursor(Instant at, long id) {
        static String encode(ProfileActivityRepository.ActivityRow last) {
            String raw = last.response().createdAt() + "|" + last.activityId();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static ActivityCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new ActivityCursor(
                        Instant.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
