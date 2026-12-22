package com.myportfy.engagement.application;

import static com.myportfy.account.domain.Role.ADMIN;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.application.MentionResolver;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.request.CommentRequest;
import com.myportfy.engagement.api.request.CommentUpdateRequest;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.api.response.CommentResponseMapper;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.domain.UserMentionedEvent;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.platform.infrastructure.config.ContentQuotaProperties;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import com.myportfy.social.application.UserActivityService;
import java.time.Instant;
import java.util.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PostCommentService {
    private static final int FIRST_REPLIES_PER_ROOT = 5;
    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final CommentReactionRepository commentReactions;
    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final ApplicationEventPublisher events;
    private final ImageStorageService imageStorage;
    private final ImageCleanupService imageCleanup;
    private final DistributedCache cache;
    private final EngagementQueryRepository queries;
    private final MentionResolver mentions;
    private final ContentQuotaProperties quotas;
    private final BlockMuteService blockMutes;
    private final UserActivityService activities;

    public PostCommentService(
            PostRepository p,
            PostCommentRepository c,
            CommentReactionRepository cr,
            ConfirmedUser cu,
            CurrentUserProvider cur,
            ApplicationEventPublisher e,
            ImageStorageService img,
            ImageCleanupService cleanup,
            DistributedCache cache,
            EngagementQueryRepository queries,
            MentionResolver mentions,
            ContentQuotaProperties quotas,
            BlockMuteService blockMutes,
            UserActivityService activities) {
        posts = p;
        comments = c;
        commentReactions = cr;
        confirmedUser = cu;
        currentUser = cur;
        events = e;
        imageStorage = img;
        imageCleanup = cleanup;
        this.cache = cache;
        this.queries = queries;
        this.mentions = mentions;
        this.quotas = quotas;
        this.blockMutes = blockMutes;
        this.activities = activities;
    }

    private Post post(Long id) {
        return posts.findById(id)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
    }

    private PostComment comment(Long postId, Long id) {
        return comments.findByIdAndPostId(id, postId)
                .orElseThrow(() -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
    }
    // Lock na linha do comentario durante reagir/desreagir (corrida do
    // mesmo usuario vira sequencial, sem dobrar contador).
    private PostComment commentForUpdate(Long postId, Long id) {
        return comments.findByIdAndPostIdForUpdate(id, postId)
                .orElseThrow(() -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
    }
    // Oculto pela moderação é inexistente para quem não é o autor
    // (404 genérico, mesmo padrão do bloqueio): terceiro não lê nem
    // interage por id; o autor continua no próprio conteúdo.
    private void requirePostVisible(Post post, Long userId) {
        if (post.getHiddenAt() != null && !post.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
    }

    private void requireCommentVisible(PostComment comment, Long userId) {
        if (comment.getHiddenAt() != null && !comment.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
    }

    private String clean(String content, boolean imageOnlyAllowed) {
        String value = content == null ? "" : content.trim();
        if ((value.isEmpty() && !imageOnlyAllowed) || value.length() > 2000)
            throw InteractionException.unprocessable(
                    "COMMENT_CONTENT_INVALID", "Comentário deve ter entre 1 e 2000 caracteres.");
        return value;
    }

    private String cleanImageUrl(String url) {
        if (url == null || url.isBlank()) return null;
        String value = url.trim();
        if (!(value.startsWith("https://") || value.startsWith("http://")) || value.length() > 1024)
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Imagem do comentário inválida.");
        return value;
    }

    @Transactional
    public CommentResponse create(Long postId, CommentRequest request) {
        // Lock na linha do autor antes de contar a cota (idem PostService).
        User author = confirmedUser.requireForUpdate();
        if (comments.countByAuthorIdAndCreatedAtAfter(
                        author.getId(), Instant.now().minusSeconds(60))
                >= quotas.commentsPerMinute())
            throw new ContentQuotaExceededException("Muitos comentários em pouco tempo. Aguarde um minuto.");
        Post post = post(postId);
        requirePostVisible(post, author.getId());
        String imageUrl = cleanImageUrl(request.imageUrl());
        String content = clean(request.content(), imageUrl != null);
        PostComment parent = null;
        Long parentAuthorId = null;
        if (request.parentId() != null) {
            parent = comments.findById(request.parentId())
                    .orElseThrow(() ->
                            InteractionException.unprocessable("COMMENT_PARENT_INVALID", "Comentário pai inválido."));
            if (!parent.getPost().getId().equals(postId))
                throw InteractionException.unprocessable(
                        "COMMENT_PARENT_INVALID", "Comentário pai pertence a outra postagem.");
            requireCommentVisible(parent, author.getId());
            parentAuthorId = parent.getAuthor().getId();
        }
        // Bloqueio com o autor do post (ou do comentario pai) corta a
        // interacao pela API; silenciar nao corta, so esconde de quem silenciou.
        blockMutes.requireInteractionAllowed(author.getId(), post.getAuthor().getId());
        if (parentAuthorId != null) blockMutes.requireInteractionAllowed(author.getId(), parentAuthorId);
        PostComment comment = new PostComment();
        comment.setPost(post);
        comment.setAuthor(author);
        comment.setParent(parent);
        // Profundidade infinita nos dados; a UI limita só a indentação visual.
        comment.setDepth(parent == null ? 0 : parent.getDepth() + 1);
        comment.setContent(content);
        comment.setImageUrl(imageUrl);
        comment.setCreatedAt(Instant.now());
        comment.setPath("pending");
        comments.saveAndFlush(comment);
        String segment = String.format("%012d", comment.getId());
        comment.setPath(parent == null ? segment : parent.getPath() + "." + segment);
        comments.saveAndFlush(comment);
        activities.commented(author.getId(), postId, comment.getId());
        posts.addCommentCount(postId, 1);
        // Contador exibido no feed público mudou: invalida a página base.
        cache.evictByPrefix("content:feed:public:");
        events.publishEvent(new PostCommentedEvent(
                postId, comment.getId(), author.getId(), post.getAuthor().getId(), parentAuthorId));
        List<Long> mentioned = mentions.mentionedIds(content, author.getId());
        if (!mentioned.isEmpty())
            events.publishEvent(new UserMentionedEvent(postId, comment.getId(), author.getId(), mentioned));
        return CommentResponseMapper.toResponse(comment, 0, null, List.of(), List.of());
    }

    @Transactional
    public CommentResponse update(Long postId, Long commentId, CommentUpdateRequest request) {
        User author = confirmedUser.require();
        post(postId);
        PostComment comment = comment(postId, commentId);
        if (comment.getDeletedAt() != null)
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        if (!comment.getAuthor().getId().equals(author.getId()))
            throw InteractionException.forbidden("COMMENT_FORBIDDEN", "Você só pode editar seus comentários.");
        if (comment.getHiddenAt() != null)
            throw new InteractionException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "COMMENT_HIDDEN_BY_MODERATION",
                    "Este comentário está oculto pela moderação e não pode ser editado.");
        comment.setContent(clean(request.content(), comment.getImageUrl() != null));
        comment.setEditedAt(Instant.now());
        comments.saveAndFlush(comment);
        List<Long> mentioned = mentions.mentionedIds(comment.getContent(), author.getId());
        if (!mentioned.isEmpty())
            events.publishEvent(new UserMentionedEvent(postId, commentId, author.getId(), mentioned));
        return CommentResponseMapper.toResponse(
                comment,
                replyCounts(List.of(commentId)).getOrDefault(commentId, 0L),
                myReactions(List.of(commentId)).get(commentId),
                commentReactions.findTypesByCommentId(commentId).stream()
                        .map(Enum::name)
                        .toList(),
                List.of());
    }

    @Transactional
    public void delete(Long postId, Long commentId) {
        User author = confirmedUser.require();
        Post post = post(postId);
        PostComment comment = comment(postId, commentId);
        boolean admin =
                currentUser.principal() != null && currentUser.principal().hasRole(ADMIN);
        boolean postAuthor = post.getAuthor().getId().equals(author.getId());
        if (!admin && !postAuthor && !comment.getAuthor().getId().equals(author.getId()))
            throw InteractionException.forbidden(
                    "COMMENT_FORBIDDEN", "Você só pode apagar seus comentários ou comentários no seu post.");
        if (comment.getDeletedAt() != null) return;
        String previousImage = comment.getImageUrl();
        comment.setDeletedAt(Instant.now());
        comment.setContent("");
        comment.setImageUrl(null);
        comments.saveAndFlush(comment);
        activities.commentDeleted(commentId);
        imageCleanup.deleteIfUnreferenced(previousImage);
        posts.addCommentCount(postId, -1);
        cache.evictByPrefix("content:feed:public:");
    }

    private Map<Long, ReactionType> myReactions(Collection<Long> ids) {
        if (ids.isEmpty() || currentUser.id() == null) return Map.of();
        Map<Long, ReactionType> map = new HashMap<>();
        commentReactions.findMyReactions(currentUser.id(), ids).forEach(r -> map.put((Long) r[0], (ReactionType) r[1]));
        return map;
    }

    private Map<Long, Long> replyCounts(Collection<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<Long, Long> map = new HashMap<>();
        comments.countReplies(ids).forEach(r -> map.put((Long) r[0], (Long) r[1]));
        return map;
    }
}
