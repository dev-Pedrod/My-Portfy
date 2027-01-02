package com.myportfy.social.api.response;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.engagement.api.response.ReactionSummary;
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
            String avatarChoice,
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
     * de post no front, sem requisição por item) e {@code comment} é o
     * comentário do dono do perfil — nunca o mais relevante padrão
     * do post.
     *
     * <p>Um item por post (#1062): {@code type} e {@code createdAt}
     * são os da primeira ação do dono naquele post, e {@code comment}
     * é o comentário mais recente dele no mesmo post, presente sempre
     * que ele comentou — mesmo quando o item é de reação. Seguir
     * continua um item por pessoa seguida.
     */
    public record ActivityResponse(
            String type,
            Instant createdAt,
            java.util.UUID postPublicId,
            String postTitle,
            String targetUsername,
            String targetFullName,
            PostResponse post,
            ActivityCommentResponse comment) {

        public ActivityResponse withPost(PostResponse post) {
            return new ActivityResponse(
                    type, createdAt, postPublicId, postTitle, targetUsername, targetFullName, post, comment);
        }
    }

    /**
     * Comentário da atividade na medida do preview que o exibe
     * (#926): o {@code CommentResponse} inteiro viajava para uma
     * prévia que lê 9 campos — post dono, pai, profundidade, edição,
     * remoção, replyTo e o {@code publicId} do autor não são lidos
     * nesta superfície e não saem daqui. O autor vai no {@link
     * AuthorResponse} sem {@code publicId} (a navegação da prévia é
     * pelo username).
     */
    public record ActivityCommentResponse(
            java.util.UUID publicId,
            String content,
            String imageUrl,
            AuthorResponse author,
            Instant createdAt,
            long replyCount,
            int reactionCount,
            String myReaction,
            List<ReactionSummary> reactionSummary) {}

    /** Página keyset de interações (created_at, id). */
    public record ActivityPage(List<ActivityResponse> items, String nextCursor) {}
}
