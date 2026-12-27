package com.myportfy.engagement.application;

import static com.myportfy.account.domain.Role.ADMIN;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.application.MentionResolver;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.application.PostViewTracker;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.TextTags;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.request.CommentRequest;
import com.myportfy.engagement.api.request.CommentUpdateRequest;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.api.response.CommentResponseMapper;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.domain.UserMentionedEvent;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageStorageService;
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
    /**
     * Resolve o identificador do post da rota de comentários: só o
     * publicId (UUID, #592); id sequencial ou formato inválido é 404.
     */
    @Transactional(readOnly = true)
    public Long resolvePostId(String raw) {
        try {
            return posts.findByPublicId(java.util.UUID.fromString(raw))
                    .map(com.myportfy.content.domain.Post::getId)
                    .orElseThrow(
                            () -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
        } catch (IllegalArgumentException notUuid) {
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        }
    }

    /**
     * Resolve o identificador de comentário da rota: só o publicId
     * (UUID, #592). Desconhecido, sequencial ou mal formado é 404.
     */
    @Transactional(readOnly = true)
    public Long resolveCommentId(String raw) {
        try {
            return comments.findByPublicId(java.util.UUID.fromString(raw))
                    .map(PostComment::getId)
                    .orElseThrow(
                            () -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
        } catch (IllegalArgumentException notUuid) {
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        }
    }

    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final ApplicationEventPublisher events;
    private final ImageCleanupService imageCleanup;
    private final ImageStorageService storage;
    private final CommentReadSupport readSupport;
    private final MentionResolver mentions;
    private final ContentQuotaProperties quotas;
    private final BlockMuteService blockMutes;
    private final UserActivityService activities;
    private final PostViewTracker views;
    private final UserService userService;

    public PostCommentService(
            PostRepository p,
            PostCommentRepository c,
            ConfirmedUser cu,
            CurrentUserProvider cur,
            ApplicationEventPublisher e,
            ImageCleanupService cleanup,
            ImageStorageService storage,
            CommentReadSupport readSupport,
            MentionResolver mentions,
            ContentQuotaProperties quotas,
            BlockMuteService blockMutes,
            UserActivityService activities,
            PostViewTracker views,
            UserService userService) {
        posts = p;
        comments = c;
        confirmedUser = cu;
        currentUser = cur;
        events = e;
        imageCleanup = cleanup;
        this.storage = storage;
        this.readSupport = readSupport;
        this.mentions = mentions;
        this.quotas = quotas;
        this.blockMutes = blockMutes;
        this.activities = activities;
        this.views = views;
        this.userService = userService;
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
        // Só URL de upload dos nossos provedores (#748): host
        // arbitrário viraria <img> no feed e no detalhe — pixel de
        // rastreamento e mídia fora do pipeline de moderação/deleção.
        // O front legítimo só envia a URL que o upload devolveu.
        if (!(value.startsWith("https://") || value.startsWith("http://"))
                || value.length() > 1024
                || !storage.isStorageUrl(value))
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
        if (request.parentPublicId() != null) {
            parent = comments.findByPublicId(request.parentPublicId())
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
        if (parent != null) content = withAutomaticMention(content, parent, author.getId());
        PostComment comment = new PostComment();
        comment.setPost(post);
        comment.setAuthor(author);
        comment.setParent(parent);
        // Fio plano (#606): responder nunca cria nível novo — a
        // resposta é irmã no fio da raiz, com depth congelado em 1;
        // parent_id guarda só quem foi respondido.
        comment.setDepth(parent == null ? 0 : 1);
        comment.setRootId(parent == null ? null : threadRootId(parent));
        comment.setContent(content);
        comment.setImageUrl(imageUrl);
        comment.setCreatedAt(Instant.now());
        comment.setPath("pending");
        comments.saveAndFlush(comment);
        String segment = String.format("%012d", comment.getId());
        comment.setPath(parent == null ? segment : parent.getPath() + "." + segment);
        // A raiz do fio é ela mesma: o root_id nasce no segundo save,
        // quando o id já existe (mesmo padrão do path).
        if (comment.getRootId() == null) comment.setRootId(comment.getId());
        comments.saveAndFlush(comment);
        activities.commented(author.getId(), postId, comment.getId());
        posts.addCommentCount(postId, 1);
        views.commentChanged(author.getId(), postId);
        events.publishEvent(new PostCommentedEvent(
                postId, comment.getId(), author.getId(), post.getAuthor().getId(), parentAuthorId));
        List<Long> mentioned = mentions.mentionedIds(content, author.getId());
        if (!mentioned.isEmpty())
            events.publishEvent(
                    new UserMentionedEvent(postId, comment.getId(), author.getId(), mentioned, parentAuthorId));
        return CommentResponseMapper.toResponse(comment, 0, null, List.of());
    }

    /**
     * Raiz do fio de um comentário pai: o root_id dele (raiz aponta
     * para si mesma). Pai legado sem root_id preenchido só existe
     * fora da escrita do serviço; aí a raiz é o próprio pai quando
     * ele é raiz, senão o root_id do pai dele — nunca uma busca nova.
     */
    private Long threadRootId(PostComment parent) {
        if (parent.getRootId() != null) return parent.getRootId();
        return parent.getParent() == null ? parent.getId() : parent.getParent().getRootId();
    }

    /**
     * Menção real automática ao autor respondido (#606): o
     * {@code @username} dele entra prefixado ao conteúdo e a menção
     * é registrada pelo mesmo caminho das digitadas (a extração de
     * {@code TextTags} trabalha com conjunto, então quem já começa
     * o texto mencionando o respondido não duplica). Responder ao
     * próprio comentário não gera menção a si mesmo.
     */
    private String withAutomaticMention(String content, PostComment parent, Long authorId) {
        User parentAuthor = parent.getAuthor();
        if (parentAuthor.getId().equals(authorId)) return content;
        String username = parentAuthor.getUsername();
        boolean alreadyMentioned =
                TextTags.mentions(content).stream().anyMatch(name -> name.equalsIgnoreCase(username));
        if (alreadyMentioned) return content;
        return "@" + username + (content.isEmpty() ? "" : " " + content);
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
        if (!mentioned.isEmpty()) {
            // Editar não muda a relação de resposta: quem manda na
            // supressão da MENTION é o parent_id salvo, não o texto.
            Long parentAuthorId = comment.getParent() == null
                    ? null
                    : comment.getParent().getAuthor().getId();
            events.publishEvent(new UserMentionedEvent(postId, commentId, author.getId(), mentioned, parentAuthorId));
        }
        return CommentResponseMapper.toResponse(
                comment,
                readSupport.replyCounts(List.of(commentId)).getOrDefault(commentId, 0L),
                readSupport.myReactions(List.of(commentId)).get(commentId),
                readSupport.reactionSummary(commentId));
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
        // Captura antes do update em massa: addCommentCount limpa o
        // persistence context e o autor lazy não deve ser acessado depois.
        Long commentAuthorId = comment.getAuthor().getId();
        comment.setDeletedAt(Instant.now());
        comment.setContent("");
        comment.setImageUrl(null);
        comments.saveAndFlush(comment);
        activities.commentDeleted(commentId);
        imageCleanup.deleteIfUnreferenced(previousImage);
        // Autor desativado: a contribuição dele já saiu dos
        // contadores na desativação (#833) — repetir o delta e a
        // ressincronização subtrairia em dobro, e a restauração na
        // reativação recomputa dos comentários vivos.
        if (!userService.isDisabled(commentAuthorId)) {
            posts.addCommentCount(postId, -1);
            views.commentChanged(commentAuthorId, postId);
        }
    }
}
