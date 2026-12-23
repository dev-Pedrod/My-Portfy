package com.myportfy.social.api.response;

import com.myportfy.content.api.response.PostResponse;
import com.myportfy.engagement.api.response.CommentResponse;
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
            java.util.UUID publicId,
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

    /**
     * Uma interação pública: reagiu/comentou em post ou seguiu alguém.
     * {@code post} é a publicação interagida completa (componente normal
     * de post no front, sem requisição por item) e {@code comment}, nas
     * interações de comentário, é o comentário do dono do perfil —
     * nunca o mais relevante padrão do post.
     */
    public record ActivityResponse(
            Long id,
            String type,
            Instant createdAt,
            Long postId,
            java.util.UUID postPublicId,
            String postTitle,
            String postAuthorUsername,
            java.util.UUID targetUserPublicId,
            String targetUsername,
            String targetFullName,
            String targetProfilePictureURL,
            PostResponse post,
            CommentResponse comment) {

        public ActivityResponse withPost(PostResponse post) {
            return new ActivityResponse(
                    id,
                    type,
                    createdAt,
                    postId,
                    postPublicId,
                    postTitle,
                    postAuthorUsername,
                    targetUserPublicId,
                    targetUsername,
                    targetFullName,
                    targetProfilePictureURL,
                    post,
                    comment);
        }
    }

    /** Página keyset de interações (created_at, id). */
    public record ActivityPage(List<ActivityResponse> items, String nextCursor) {}
}
