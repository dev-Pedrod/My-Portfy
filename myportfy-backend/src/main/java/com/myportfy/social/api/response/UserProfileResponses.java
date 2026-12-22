package com.myportfy.social.api.response;

import com.myportfy.content.api.response.PostResponse;
import java.time.Instant;
import java.util.List;

/** Perfil público social (/u/:username) e suas listas keyset. */
public final class UserProfileResponses {
    private UserProfileResponses() {}

    /**
     * Cabeçalho do perfil. {@code postsVisible} falso quando há
     * bloqueio em qualquer direção: o bloqueado vê cabeçalho e botão
     * do portfólio, mas não posts nem interações (a direção do
     * bloqueio não é exposta). {@code showInteractions} é a
     * preferência do dono; a API já esconde a lista de terceiros
     * quando desligada.
     */
    public record UserProfileResponse(
            Long id,
            String username,
            String fullName,
            String profilePictureURL,
            String gender,
            String headline,
            long followerCount,
            long followingCount,
            long postCount,
            boolean followedByMe,
            boolean mutedByMe,
            boolean blockedByMe,
            boolean postsVisible,
            boolean showInteractions,
            boolean isMe,
            String portfolioSlug,
            List<PostResponse> recentPosts,
            boolean hasMorePosts) {}

    /** Página keyset de posts do perfil (sem COUNT, size+1). */
    public record ProfilePostPage(List<PostResponse> items, String nextCursor) {}

    /** Uma interação pública: reagiu/comentou em post ou seguiu alguém. */
    public record ActivityResponse(
            Long id,
            String type,
            Instant createdAt,
            Long postId,
            String postTitle,
            String postAuthorUsername,
            Long targetUserId,
            String targetUsername,
            String targetFullName,
            String targetProfilePictureURL) {}

    /** Página keyset de interações (created_at, id). */
    public record ActivityPage(List<ActivityResponse> items, String nextCursor) {}
}
