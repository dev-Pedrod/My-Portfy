package com.myportfy.engagement.application;

import static com.myportfy.account.domain.Role.ADMIN;

import com.myportfy.account.api.response.UserMapper;
import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.application.MentionResolver;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.InteractionDtos.*;
import com.myportfy.engagement.domain.CommentReaction;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.domain.UserMentionedEvent;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository.CommentRow;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageMetadataStripper;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.platform.infrastructure.config.ContentQuotaProperties;
import com.myportfy.shared.api.Cursor;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import com.myportfy.social.application.UserActivityService;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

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
    /**
     * Raizes em 2 queries no pior caso: projecao das raizes (autor,
     * contador de respostas e minha reacao no mesmo SQL) + primeiras
     * respostas de todas elas em lote. Sem post: a projecao volta null
     * (a existencia vem do LEFT JOIN, sem query extra de checagem).
     */
    @Transactional(readOnly = true)
    public CursorPage<CommentDto> roots(Long postId, String cursorRaw, Integer limit, String sort) {
        int size = Cursor.clampLimit(limit);
        long me = currentUser.id() == null ? -1L : currentUser.id();
        List<CommentRow> rows;
        String next = null;
        if ("relevant".equalsIgnoreCase(sort)) {
            Double cursorScore = Double.MAX_VALUE;
            Long cursorId = 0L;
            if (cursorRaw != null && !cursorRaw.isBlank()) {
                try {
                    String[] parts =
                            new String(Base64.getUrlDecoder().decode(cursorRaw), StandardCharsets.UTF_8).split(":");
                    cursorScore = Double.parseDouble(parts[0]);
                    cursorId = Long.parseLong(parts[1]);
                } catch (Exception e) {
                    throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
                }
            }
            rows = queries.rootsByRelevance(me, postId, cursorScore, cursorId, size + 1);
            if (rows == null) throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
            boolean more = rows.size() > size;
            if (more) rows = new ArrayList<>(rows.subList(0, size));
            if (more && !rows.isEmpty()) {
                CommentRow last = rows.get(rows.size() - 1);
                next = Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString((last.score() + ":" + last.id()).getBytes(StandardCharsets.UTF_8));
            }
        } else {
            Cursor cursor = Cursor.decodeAsc(cursorRaw);
            rows = queries.roots(me, postId, cursor.createdAt(), cursor.id(), size + 1);
            if (rows == null) throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
            boolean more = rows.size() > size;
            if (more) rows = new ArrayList<>(rows.subList(0, size));
            next = more && !rows.isEmpty()
                    ? Cursor.encode(
                            rows.get(rows.size() - 1).createdAt(),
                            rows.get(rows.size() - 1).id())
                    : null;
        }
        Map<Long, List<CommentDto>> firstByRoot = Map.of();
        if (!rows.isEmpty()) {
            firstByRoot = new HashMap<>();
            for (CommentRow reply :
                    queries.firstReplies(me, rows.stream().map(CommentRow::id).toList(), FIRST_REPLIES_PER_ROOT)) {
                firstByRoot
                        .computeIfAbsent(reply.parentId(), k -> new ArrayList<>())
                        .add(toDto(reply, List.of()));
            }
        }
        Map<Long, List<CommentDto>> first = firstByRoot;
        return new CursorPage<>(
                rows.stream()
                        .map(r -> toDto(r, first.getOrDefault(r.id(), List.of())))
                        .toList(),
                next);
    }
    /** Previa do feed: comentario mais relevante por post, em lote. */
    @Transactional(readOnly = true)
    public java.util.Map<Long, CommentDto> topComments(java.util.List<Long> postIds) {
        if (postIds == null || postIds.isEmpty()) return java.util.Map.of();
        java.util.List<Long> ids = postIds.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .limit(50)
                .toList();
        if (ids.isEmpty()) return java.util.Map.of();
        long me = currentUser.id() == null ? -1L : currentUser.id();
        java.util.Map<Long, CommentDto> out = new java.util.LinkedHashMap<>();
        for (CommentRow r : queries.topComments(me, ids)) out.put(r.postId(), toDto(r, List.of()));
        return out;
    }

    private CommentDto toDto(CommentRow r, List<CommentDto> replies) {
        boolean deleted = r.deletedAt() != null;
        return new CommentDto(
                r.id(),
                r.postId(),
                r.parentId(),
                r.depth(),
                deleted ? null : r.content(),
                deleted ? null : r.imageUrl(),
                r.author(),
                r.createdAt(),
                r.editedAt(),
                deleted,
                r.replyCount(),
                r.reactionCount(),
                r.myReactionType() != null,
                r.myReactionType(),
                r.reactionTypes(),
                replies,
                r.hiddenAt() != null);
    }

    private Map<Long, ReactionType> myReactions(Collection<Long> ids) {
        if (ids.isEmpty() || currentUser.id() == null) return Map.of();
        Map<Long, ReactionType> map = new HashMap<>();
        commentReactions.findMyReactions(currentUser.id(), ids).forEach(r -> map.put((Long) r[0], (ReactionType) r[1]));
        return map;
    }
    /** Respostas em 1 query de projecao (existencia do pai incluida). */
    @Transactional(readOnly = true)
    public CursorPage<CommentDto> replies(Long postId, Long commentId, String cursorRaw, Integer limit) {
        Cursor cursor = Cursor.decodeAsc(cursorRaw);
        int size = Cursor.clampLimit(limit);
        long me = currentUser.id() == null ? -1L : currentUser.id();
        List<CommentRow> rows = queries.replies(me, postId, commentId, cursor.createdAt(), cursor.id(), size + 1);
        if (rows == null) {
            // Distingue post inexistente de comentario inexistente so no erro.
            post(postId);
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        }
        boolean more = rows.size() > size;
        if (more) rows = new ArrayList<>(rows.subList(0, size));
        String next = more && !rows.isEmpty()
                ? Cursor.encode(
                        rows.get(rows.size() - 1).createdAt(),
                        rows.get(rows.size() - 1).id())
                : null;
        return new CursorPage<>(rows.stream().map(r -> toDto(r, List.of())).toList(), next);
    }

    private Map<Long, Long> replyCounts(Collection<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<Long, Long> map = new HashMap<>();
        comments.countReplies(ids).forEach(r -> map.put((Long) r[0], (Long) r[1]));
        return map;
    }

    @Transactional
    public CommentDto create(Long postId, CommentRequest request) {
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
        return toDto(comment, 0, null, List.of(), List.of());
    }

    @Transactional
    public CommentDto update(Long postId, Long commentId, CommentUpdateRequest request) {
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
        return toDto(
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

    private ReactionType parseType(String type) {
        if (type == null || type.isBlank()) return ReactionType.LIGHTNING;
        try {
            return ReactionType.valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw InteractionException.unprocessable("INVALID_REACTION_TYPE", "Tipo de reação inválido.");
        }
    }

    @Transactional
    public CommentReactionResponse react(Long postId, Long commentId, String typeRaw) {
        ReactionType type = parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = post(postId);
        requirePostVisible(post, user.getId());
        PostComment comment = commentForUpdate(postId, commentId);
        requireCommentVisible(comment, user.getId());
        blockMutes.requireInteractionAllowed(user.getId(), post.getAuthor().getId());
        blockMutes.requireInteractionAllowed(user.getId(), comment.getAuthor().getId());
        if (comment.getDeletedAt() != null)
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        var existing = commentReactions.findByCommentIdAndUserId(commentId, user.getId());
        if (existing.isEmpty()) {
            commentReactions.saveAndFlush(new CommentReaction(comment, user, type));
            comments.addReactionCount(commentId, 1);
        } else if (existing.get().getType() != type) {
            existing.get().setType(type);
            commentReactions.saveAndFlush(existing.get());
        }
        PostComment fresh = comments.findById(commentId).orElseThrow();
        return new CommentReactionResponse(commentId, fresh.getReactionCount(), true, type);
    }

    @Transactional
    public CommentReactionResponse unreact(Long postId, Long commentId) {
        User user = confirmedUser.require();
        requirePostVisible(post(postId), user.getId());
        requireCommentVisible(commentForUpdate(postId, commentId), user.getId());
        var existing = commentReactions.findByCommentIdAndUserId(commentId, user.getId());
        ReactionType type = existing.map(CommentReaction::getType).orElse(ReactionType.LIGHTNING);
        if (existing.isPresent()) {
            commentReactions.delete(existing.get());
            commentReactions.flush();
            comments.addReactionCount(commentId, -1);
        }
        PostComment fresh = comments.findById(commentId).orElseThrow();
        return new CommentReactionResponse(commentId, fresh.getReactionCount(), false, type);
    }

    public String uploadImage(Long postId, MultipartFile file) {
        User user = confirmedUser.require();
        // Post inexistente (ou oculto para terceiro): 404 antes de ler/
        // processar os bytes e de tocar no storage, para upload órfão não
        // consumir banda nem cota.
        requirePostVisible(post(postId), user.getId());
        if (file == null || file.isEmpty())
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Nenhuma imagem enviada.");
        if (file.getSize() > 5L * 1024 * 1024)
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "A imagem deve ter no máximo 5MB.");
        String contentType =
                file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!Set.of("image/jpeg", "image/png", "image/webp", "image/gif").contains(contentType))
            throw InteractionException.unprocessable(
                    "COMMENT_IMAGE_INVALID", "Formato não suportado. Use JPG, PNG, WebP ou GIF.");
        try {
            byte[] bytes = file.getBytes();
            if (!magicMatches(bytes, contentType))
                throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Arquivo não é uma imagem válida.");
            // Bytes crus sem EXIF/XMP (GIF animado não passa por conversão no
            // back e não carrega EXIF).
            byte[] clean = ImageMetadataStripper.strip(bytes, contentType);
            return imageStorage
                    .uploadFile(new ByteArrayInputStream(clean), "COMMENT-" + UUID.randomUUID(), contentType)
                    .toString();
        } catch (InteractionException e) {
            throw e;
        } catch (Exception e) {
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Não foi possível enviar a imagem.");
        }
    }

    private boolean magicMatches(byte[] b, String type) {
        if (b.length < 12) return false;
        return switch (type) {
            case "image/jpeg" -> (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8;
            case "image/png" -> (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
            case "image/gif" -> b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8';
            case "image/webp" -> b[0] == 'R'
                    && b[1] == 'I'
                    && b[2] == 'F'
                    && b[3] == 'F'
                    && b[8] == 'W'
                    && b[9] == 'E'
                    && b[10] == 'B'
                    && b[11] == 'P';
            default -> false;
        };
    }

    private CommentDto toDto(
            PostComment c, long replyCount, ReactionType mine, List<String> reactionTypes, List<CommentDto> replies) {
        boolean deleted = c.getDeletedAt() != null;
        return new CommentDto(
                c.getId(),
                c.getPost().getId(),
                c.getParent() == null ? null : c.getParent().getId(),
                c.getDepth(),
                deleted ? null : c.getContent(),
                deleted ? null : c.getImageUrl(),
                UserMapper.toResponse(c.getAuthor()),
                c.getCreatedAt(),
                c.getEditedAt(),
                deleted,
                replyCount,
                c.getReactionCount(),
                mine != null,
                mine == null ? null : mine.name(),
                reactionTypes,
                replies,
                c.getHiddenAt() != null);
    }
}
