package com.myportfy.content.application;
import com.myportfy.media.domain.Email;

import com.myportfy.content.api.PostMapper;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.PostCreatedEvent;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.api.UserPrincipal;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.api.CachedFeedPage;
import com.myportfy.content.api.FeedPage;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import java.time.Duration;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.content.application.CategoryService;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.richtext.RichTextSanitizer;
import com.myportfy.shared.mentions.TextTags;
import com.myportfy.shared.application.ContentQuotaProperties;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.identity.application.MentionResolver;
import com.myportfy.engagement.domain.UserMentionedEvent;
import org.springframework.context.ApplicationEventPublisher;
import com.myportfy.shared.domain.EmailNotConfirmedException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.shared.application.FillNullProperty;
import com.myportfy.media.application.ImageUtils;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.image.BufferedImage;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static com.myportfy.identity.domain.Role.ADMIN;
import static java.time.LocalDateTime.now;

@Service
@Slf4j
public class PostService {

    static final int MAX_CATEGORIES = 10;

    private final String POST_NOT_FOUND_MESSAGE = "Nenhuma postagem encontrada...";
    private final String CREATE_AUTHORIZARTION_EXCEPTION_MESSAGE = "Você precisa confirmar seu e-mail para fazer postagens.";
    private final String DELETE_AUTHORIZARTION_EXCEPTION_MESSAGE = "Você não pode deletar a postagem de outras pessoas...";
    private final String UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE = "Você não pode alterar a postagem de outras pessoas...";

    private final PostRepository postRepository;
    private final PostReactionRepository postReactionRepository;
    private final UserService userService;
    private final CategoryService categoryService;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;

    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final FeedQueryRepository feedQuery;
    private final MentionResolver mentions;
    private final ContentQuotaProperties quotas;
    private final ApplicationEventPublisher events;
    private final com.myportfy.identity.application.UserActivityService activities;

    public PostService(PostRepository postRepository, PostReactionRepository postReactionRepository, UserService userService, CategoryService categoryService, ImageStorageService imageStorageService, ImageCleanupService imageCleanup, CurrentUserProvider currentUser, DistributedCache cache, FeedQueryRepository feedQuery, MentionResolver mentions, ApplicationEventPublisher events, ContentQuotaProperties quotas, com.myportfy.identity.application.UserActivityService activities) {
        this.mentions = mentions;
        this.quotas = quotas;
        this.events = events;
        this.feedQuery = feedQuery;
        this.cache = cache;
        this.currentUser = currentUser;
        this.postRepository = postRepository;
        this.postReactionRepository = postReactionRepository;
        this.userService = userService;
        this.categoryService = categoryService;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.activities = activities;
    }

    /**
     * Feed publico por cursor (keyset), projecao DTO unica sem COUNT:
     * anonimo 1 query (0 com cache quente), logado 1 query com a
     * minha reacao em LEFT JOIN na mesma projecao. A primeira pagina
     * base (sem dado pessoal) fica 60s no cache distribuido e so o
     * anonimo a usa: o feed logado filtra silenciados/bloqueados na
     * propria projecao (#264), entao pagina compartilhada vazaria
     * conteudo escondido e quebraria o cursor. Logado sempre projeta
     * (1 query, mesmo orcamento).
     */
    @Transactional(readOnly = true)
    public FeedPage feed(String cursorRaw, Integer sizeRaw, String search,
                         Long categoryId, String categoryName) {
        return feed(cursorRaw, sizeRaw, search, categoryId, categoryName, null);
    }

    @Transactional(readOnly = true)
    public FeedPage feed(String cursorRaw, Integer sizeRaw, String search,
                         Long categoryId, String categoryName, String scope) {
        return feed(cursorRaw, sizeRaw, search, categoryId, categoryName,
                scope, null);
    }

    /**
     * Escopo do feed: {@code general} (padrão, público e cacheado) ou
     * {@code following} (exige login; posts de quem sigo e os meus,
     * fanout-on-read em 1 query de projeção, sem cache compartilhado
     * porque o resultado é pessoal). Ordenação: {@code recent}
     * (padrão, keyset created_at/id) ou {@code relevant} (score sobre
     * contadores desnormalizados, janela de 30 dias, cursor com asOf
     * fixo + score + id; global no escopo geral, portanto cacheável
     * para o anônimo como o feed atual).
     */
    @Transactional(readOnly = true)
    public FeedPage feed(String cursorRaw, Integer sizeRaw, String search,
                         Long categoryId, String categoryName, String scope,
                         String sort) {
        boolean following = parseScope(scope);
        boolean relevant = parseSort(sort);
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        String term = normalizeSearch(search);
        String category = normalizeCategoryName(categoryName);
        boolean hasCursor = cursorRaw != null && !cursorRaw.isBlank();
        if (following && currentUser.id() == null) {
            throw new InteractionException(
                    org.springframework.http.HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Você precisa estar logado para ver o feed Seguindo.");
        }
        if (following || hasCursor || currentUser.id() != null) {
            return relevant
                    ? loadRelevantFeed(cursorRaw, size, term, categoryId,
                            category, following)
                    : loadFeed(FeedCursor.decode(cursorRaw), size, term,
                            categoryId, category, !hasCursor, following);
        }
        String key = "content:feed:public:" + (relevant ? "relevant:" : "")
                + size + ":" + term + ":" + categoryId + ":" + category;
        java.util.Optional<CachedFeedPage> cached =
                cache.get(key, CachedFeedPage.class);
        if (cached.isPresent()) {
            return FeedPage.of(cached.get().content(),
                    cached.get().nextCursor(), size, true);
        }
        FeedPage page = relevant
                ? loadRelevantFeed(null, size, term, categoryId, category,
                        false)
                : loadFeed(null, size, term, categoryId, category, true,
                        false);
        // So o anonimo chega aqui: a copia em cache nao tem dado pessoal.
        cache.put(key, new CachedFeedPage(
                page.content().stream().map(PostService::stripped).toList(),
                page.nextCursor()), Duration.ofSeconds(60));
        return page;
    }

    private static boolean parseSort(String sort) {
        if (sort == null || sort.isBlank()
                || sort.equalsIgnoreCase("recent")
                // Legado do Pageable do Spring que clientes antigos
                // ainda mandam: equivale a mais recentes.
                || sort.equalsIgnoreCase("createdAt,desc")
                || sort.equalsIgnoreCase("createdAt")) {
            return false;
        }
        if (sort.equalsIgnoreCase("relevant")) {
            return true;
        }
        throw InteractionException.unprocessable(
                "INVALID_FEED_SORT", "Ordenação do feed inválida.");
    }

    private FeedPage loadRelevantFeed(String cursorRaw, int size, String term,
                                      Long categoryId, String category,
                                      boolean followingOnly) {
        log.info("Fetching relevant posts (search={}, categoryId={}, category={})",
                term, categoryId, category);
        RelevantCursor cursor = RelevantCursor.decode(cursorRaw);
        java.time.LocalDateTime asOf = cursor == null
                ? java.time.LocalDateTime.now(java.time.ZoneOffset.UTC)
                : cursor.asOf();
        Long me = currentUser.id();
        var rows = feedQuery.feedRelevant(
                me == null ? -1L : me, asOf,
                cursor == null ? Double.MAX_VALUE : cursor.score(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1,
                term == null ? null : "%" + term + "%",
                categoryId, category, followingOnly);
        boolean hasNext = rows.size() > size;
        var page = hasNext ? rows.subList(0, size) : rows;
        List<PostGetDto> content = page.stream()
                .map(com.myportfy.content.infrastructure.FeedQueryRepository.ScoredPost::post)
                .toList();
        String nextCursor = hasNext && !page.isEmpty()
                ? RelevantCursor.encode(asOf, page.get(page.size() - 1))
                : null;
        return FeedPage.of(content, nextCursor, size, cursor == null);
    }

    private static boolean parseScope(String scope) {
        if (scope == null || scope.isBlank() || scope.equalsIgnoreCase("general")) {
            return false;
        }
        if (scope.equalsIgnoreCase("following")) {
            return true;
        }
        throw InteractionException.unprocessable(
                "INVALID_FEED_SCOPE", "Escopo de feed inválido.");
    }

    private FeedPage loadFeed(FeedCursor cursor, int size, String term,
                              Long categoryId, String category, boolean first,
                              boolean followingOnly) {
        log.info("Fetching posts (search={}, categoryId={}, category={})",
                term, categoryId, category);
        Long me = currentUser.id();
        List<PostGetDto> rows = feedQuery.feed(
                me == null ? -1L : me,
                cursor == null ? FeedCursor.FIRST_AT : cursor.createdAt(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1,
                term == null ? null : "%" + term + "%",
                categoryId, category, followingOnly);
        boolean hasNext = rows.size() > size;
        List<PostGetDto> content = hasNext
                ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !content.isEmpty()
                ? FeedCursor.encode(content.get(content.size() - 1)) : null;
        return FeedPage.of(content, nextCursor, size, first);
    }

    /** Copia sem dado pessoal, para a pagina base do cache. */
    private static PostGetDto stripped(PostGetDto dto) {
        PostGetDto copy = copyOf(dto);
        copy.setReactedByMe(false);
        copy.setMyReactionType(null);
        copy.setFavoritedByMe(false);
        if (copy.getAuthor() != null) {
            copy.getAuthor().setFollowedByMe(false);
            copy.getAuthor().setMutedByMe(false);
            copy.getAuthor().setBlockedByMe(false);
        }
        return copy;
    }

    private static PostGetDto copyOf(PostGetDto dto) {
        PostGetDto copy = new PostGetDto();
        copy.setId(dto.getId());
        copy.setCreatedAt(dto.getCreatedAt());
        copy.setUpdatedAt(dto.getUpdatedAt());
        copy.setDisabledAt(dto.getDisabledAt());
        copy.setTitle(dto.getTitle());
        copy.setContent(dto.getContent());
        copy.setDescription(dto.getDescription());
        copy.setImageURL(dto.getImageURL());
        if (dto.getAuthor() != null) {
            com.myportfy.identity.api.UserGetDto author =
                    new com.myportfy.identity.api.UserGetDto(
                            dto.getAuthor().getId(),
                            dto.getAuthor().getCreatedAt(),
                            dto.getAuthor().getUpdatedAt(),
                            dto.getAuthor().getDisabledAt(),
                            dto.getAuthor().getUsername(),
                            dto.getAuthor().getFullName(),
                            dto.getAuthor().getProfilePictureURL(),
                            dto.getAuthor().getGender());
            author.setFollowedByMe(dto.getAuthor().isFollowedByMe());
            author.setMutedByMe(dto.getAuthor().isMutedByMe());
            author.setBlockedByMe(dto.getAuthor().isBlockedByMe());
            copy.setAuthor(author);
        }
        copy.setCategories(dto.getCategories());
        copy.setReactionCount(dto.getReactionCount());
        copy.setReactionTypes(dto.getReactionTypes());
        copy.setCommentCount(dto.getCommentCount());
        copy.setFavoritedByMe(dto.isFavoritedByMe());
        return copy;
    }

    /**
     * Cursor opaco do feed: (createdAt com precisao total, id). O
     * Cursor generico usa epochMilli e truncaria os microssegundos de
     * _post.created_at, pulando posts do mesmo milissegundo.
     */
    private record FeedCursor(LocalDateTime createdAt, long id) {
        static final LocalDateTime FIRST_AT =
                LocalDateTime.of(9999, 12, 31, 23, 59, 59);

        static String encode(PostGetDto last) {
            String raw = last.getCreatedAt() + "|" + last.getId();
            return java.util.Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }

        static FeedCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        java.util.Base64.getUrlDecoder().decode(raw),
                        java.nio.charset.StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new FeedCursor(
                        LocalDateTime.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable(
                        "INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }

    /**
     * Cursor de relevância: asOf fixo da primeira página (a idade não
     * muda entre páginas), score e id do último post. Contador
     * mudando durante a paginação pode repetir/omitir raramente.
     */
    private record RelevantCursor(java.time.LocalDateTime asOf, double score,
                                  long id) {
        static String encode(java.time.LocalDateTime asOf,
                             com.myportfy.content.infrastructure.FeedQueryRepository.ScoredPost last) {
            String raw = asOf + "|" + last.score() + "|" + last.post().getId();
            return java.util.Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(raw.getBytes(
                            java.nio.charset.StandardCharsets.UTF_8));
        }

        static RelevantCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        java.util.Base64.getUrlDecoder().decode(raw),
                        java.nio.charset.StandardCharsets.UTF_8);
                String[] parts = decoded.split("\\|");
                return new RelevantCursor(
                        java.time.LocalDateTime.parse(parts[0]),
                        Double.parseDouble(parts[1]),
                        Long.parseLong(parts[2]));
            } catch (Exception e) {
                throw InteractionException.unprocessable(
                        "INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }

    private static Long authorId(Post post) {
        return post.getAuthor() == null ? null : post.getAuthor().getId();
    }

    /** Termo em minúsculas e com curingas do LIKE escapados; vazio vira nulo. */
    private String normalizeSearch(String search) {
        if (search == null || search.isBlank()) {
            return null;
        }
        return search.trim().toLowerCase()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    private String normalizeCategoryName(String categoryName) {
        if (categoryName == null || categoryName.isBlank()) {
            return null;
        }
        return categoryName.trim().toLowerCase();
    }


    @Transactional(readOnly = true)
    public PostGetDto detail(Long id) {
        long me = currentUser.id() == null ? -1L : currentUser.id();
        return feedQuery.detail(id, me)
                .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
    }

    @Transactional(readOnly = true)
    public Post findById(Long id) {
        log.info("Fetching post by id {}", id);
        Optional<Post> object = postRepository.findById(id);
        return object.orElseThrow(() -> {
            log.error("Post with id: {} not found", id);
            return new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
        });
    }


    @Transactional(readOnly = true)
    public boolean reactedByMe(Long postId) {
        return myReactionType(postId) != null;
    }

    /** Tipo da reação do usuário logado no post, ou null (detalhe/modal). */
    @Transactional(readOnly = true)
    public String myReactionType(Long postId) {
        if (currentUser.id() == null) return null;
        return postReactionRepository.findByPostIdAndUserId(postId, currentUser.id())
                .map(reaction -> reaction.getType().name())
                .orElse(null);
    }

    @Transactional
    public void create(Post object, Set<Long> categoriesId) {

        // Lock na linha do autor antes de contar a cota: criações
        // concorrentes da mesma conta serializam e não furam o teto.
        User author = userService.findByIdForUpdate(currentUser.id());
        if (!Boolean.TRUE.equals(author.getIsEmailEnabled())) {
            log.error("Email not confirmed for user {} on create post", author.getUsername());
            // 403 com code EMAIL_NOT_CONFIRMED: o front mantém a sessão e
            // oferece o reenvio, sem confundir com sessão inválida.
            throw new EmailNotConfirmedException(CREATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        if (postRepository.countByAuthorIdAndCreatedAtAfter(author.getId(), now().minusDays(1)) >= quotas.postsPerDay()) throw new ContentQuotaExceededException("Limite diário de publicações atingido. Tente novamente amanhã.");
        clearProps(object);
        addCategoriesToPost(object, categoriesId, true);

        object.setCreatedAt(now());
        object.setAuthor(author);
        object.setId(null);
        postRepository.saveAndFlush(object);
        events.publishEvent(new PostCreatedEvent(object.getId(), author.getId()));
        notifyMentions(object, null, author.getId());
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        log.info("New post by {} created. id: {}", author.getUsername(), object.getId());
    }


    @Transactional
    public PostGetDto update(Post object, Set<Long> categoriesId) {
        Post updateObject = findById(object.getId());
        LocalDateTime createAt = updateObject.getCreatedAt();

        UserPrincipal user = currentUser.principal();
        requireNotHiddenFromStranger(updateObject, user.getId(),
                user.hasRole(ADMIN));
        // Checagem de autoria antes de qualquer mutacao da entidade.
        if (!user.hasRole(ADMIN) && !updateObject.getAuthor().getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on update post", user.getUsername());
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        requireNotHidden(updateObject, user.hasRole(ADMIN));

        clearProps(object);
        addCategoriesToPost(object, categoriesId, false);

        if (object.getCategories().isEmpty()) {
            object.setCategories(updateObject.getCategories());
        }

        int reactionCount = updateObject.getReactionCount();
        int commentCount = updateObject.getCommentCount();
        FillNullProperty.copyNonNullProperties(object, updateObject);
        updateObject.setReactionCount(reactionCount);
        updateObject.setCommentCount(commentCount);

        updateObject.setCreatedAt(createAt);
        // Contadores são mantidos pelas features de interação, nunca pelo update do post.
        // (FillNullProperty copia primitivos do DTO; restaurar os valores reais.)
        updateObject.setUpdatedAt(now());
        log.info("Post {} updated by {}", updateObject.getId(), user.getUsername());
        Post saved = postRepository.save(updateObject);
        notifyMentions(saved, null, user.getId());
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        // DTO montado na transacao: devolver a entidade serializava
        // author/categories LAZY sem sessao (open-in-view desligado).
        return toDtos(List.of(saved)).get(0);
    }

    @Transactional
    public void delete(Long id) {
        Post post = findById(id);
        UserPrincipal user = currentUser.principal();
        requireNotHiddenFromStranger(post, user.getId(),
                user.hasRole(ADMIN));
        if (!user.hasRole(ADMIN) && !post.getAuthor().getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on delete post", user.getUsername());
            throw new AuthorizationException(DELETE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        String previousImage = post.getImageURL();
        log.info("post {} deleted by {}", post.getId(), user.getUsername());
        postRepository.deleteById(id);
        postRepository.flush();
        activities.postDeleted(id);
        imageCleanup.deleteIfUnreferenced(previousImage);
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
    }

    /** Posts do usuário logado (seletor de destaques do portfólio), recentes primeiro. */
    @Transactional(readOnly = true)
    public List<PostGetDto> findMine(String search) {
        String term = search == null ? "" : search.trim().toLowerCase();
        List<Post> mine = postRepository.findByAuthor(currentUser.id()).stream()
                .filter(post -> term.isEmpty()
                        || (post.getTitle() != null && post.getTitle().toLowerCase().contains(term))
                        || (post.getContent() != null && post.getContent().toLowerCase().contains(term))
                        || (post.getDescription() != null && post.getDescription().toLowerCase().contains(term)))
                .sorted(java.util.Comparator.comparing(
                        com.myportfy.shared.domain.DomainEntity::getCreatedAt,
                        java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())).reversed())
                .limit(50)
                .toList();
        return toDtos(mine);
    }

    /**
     * Lista de posts -> DTOs sem N+1: categorias inicializadas em lote e
     * autores buscados numa projeção só, igual ao feed.
     */
    private List<PostGetDto> toDtos(List<Post> posts) {
        if (posts.isEmpty()) {
            return List.of();
        }
        postRepository.findAllPosts(posts);
        java.util.Map<Long, com.myportfy.identity.api.UserGetDto> authors =
                userService.authorProjections(posts.stream()
                        .map(PostService::authorId)
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toSet()));
        return posts.stream()
                .map(post -> PostMapper.toDto(post, authors.get(authorId(post))))
                .toList();
    }

    @Transactional
    public URI uploadImage(BufferedImage image, Post post, String fileName, Long userLoggedInId) {
        requireNotHiddenFromStranger(post, userLoggedInId,
                currentUser.hasRole(ADMIN));
        requireNotHidden(post, currentUser.hasRole(ADMIN));
        if (!post.getAuthor().getId().equals(userLoggedInId)) {
            log.error("Authorization exception for user {} on delete post", userLoggedInId);
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        URI uri = imageStorageService.uploadFile(
                ImageUtils.getInputStream(image, "jpg"),
                fileName,
                "image");

        String previous = post.getImageURL();
        post.setImageURL(uri.toString());
        postRepository.saveAndFlush(post);
        imageCleanup.deleteIfUnreferenced(previous);
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        log.info("Image added to post: {}", post.getId());
        return uri;
    }

    @Transactional
    public void deleteImage(Post post, Long userLoggedInId) {
        requireNotHiddenFromStranger(post, userLoggedInId,
                currentUser.hasRole(ADMIN));
        requireNotHidden(post, currentUser.hasRole(ADMIN));
        if (!currentUser.hasRole(ADMIN) && !post.getAuthor().getId().equals(userLoggedInId)) {
            log.error("Authorization exception for user {} on delete image from post", userLoggedInId);
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }

        // URL inteira: cada provedor extrai sua chave/public_id dela
        // (o antigo substring dos últimos 41 chars só servia pro S3).
        String previous = post.getImageURL();
        post.setImageURL(null);
        postRepository.saveAndFlush(post);
        imageCleanup.deleteIfUnreferenced(previous);
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        log.info("Image deleted from post: {}", post.getId());
    }

    // Post ocultado pela moderação não é editável pelo autor: editar
    // mudaria o conteúdo sob análise e ele voltaria sem nova revisão
    // ao ser restaurado. Admin mantém acesso para moderar.
    // Oculto de terceiro é inexistente (404 genérico, igual ao id
    // que não existe): 403/409 aqui viraria oráculo de existência.
    private void requireNotHiddenFromStranger(Post post, Long userId,
                                              boolean admin) {
        if (!admin && post.getHiddenAt() != null
                && !post.getAuthor().getId().equals(userId)) {
            throw new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
        }
    }

    private void requireNotHidden(Post post, boolean admin) {
        if (!admin && post.getHiddenAt() != null) {
            throw new com.myportfy.shared.domain.InteractionException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "POST_HIDDEN_BY_MODERATION",
                    "Esta publicação está oculta pela moderação e não pode ser editada.");
        }
    }

    private void clearProps(Post object) {
        String cleanDescription = "";
        String cleanTitle = "";
        // Texto rico: sanitiza no servidor e o limite de 1500 é de
        // texto puro, sem contar a marcação de formatação.
        String sanitized = RichTextSanitizer.sanitize(object.getContent().trim());
        if (RichTextSanitizer.plainLength(sanitized) > 1500
                || RichTextSanitizer.plainLength(sanitized) == 0) {
            throw InteractionException.unprocessable("POST_CONTENT_LENGTH",
                    "O conteúdo deve ter entre 1 e 1500 caracteres.");
        }
        object.setContent(sanitized);

        if (object.getDescription() != null) {
            cleanDescription = object.getDescription().replaceAll("\\s+", " ").trim();
        }
        if (object.getTitle() != null) {
            cleanTitle = object.getTitle().replaceAll("\\s+", " ").trim();
        }

        object.setDescription(cleanDescription);
        object.setTitle(cleanTitle);
    }

    /**
     * Resolve as categorias do post. Ids inexistentes sao ignorados
     * (findAllById so retorna os que existem). Sem nenhuma categoria valida:
     * na criacao usa a categoria base ("Geral", criada se nao existir) para
     * nunca bloquear o post; na edicao deixa vazio para manter as atuais.
     */
    private void notifyMentions(Post post, Long commentId, Long actorId) {
        List<Long> mentioned = mentions.mentionedIds(
                RichTextSanitizer.plainText(post.getContent()), actorId);
        if (!mentioned.isEmpty()) {
            events.publishEvent(new UserMentionedEvent(
                    post.getId(), commentId, actorId, mentioned));
        }
    }

    private void addCategoriesToPost(Post object, Set<Long> categoriesId, boolean fallbackToBase) {
        // Hashtags existentes mandam: #Tecnologia vincula a categoria e
        // dispensa seleção manual. Sem hashtag válida, vale o fluxo antigo.
        List<Category> fromHashtags = categoryService.resolveHashtags(
                TextTags.hashtags(RichTextSanitizer.plainText(object.getContent())));
        if (!fromHashtags.isEmpty()) {
            object.getCategories().clear();
            // Teto de categorias vinculadas; hashtag excedente
            // continua texto comum na publicação.
            object.getCategories().addAll(fromHashtags.stream()
                    .limit(MAX_CATEGORIES).toList());
            return;
        }
        Set<Long> ids = categoriesId == null ? Set.of() : categoriesId;
        if (ids.size() > MAX_CATEGORIES) {
            throw new com.myportfy.shared.domain.InteractionException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "TOO_MANY_CATEGORIES",
                    "A publicação aceita no máximo " + MAX_CATEGORIES
                            + " categorias.");
        }
        List<Category> categories = ids.isEmpty()
                ? List.of()
                : categoryService.findAllById(new ArrayList<>(ids));
        if (!categories.isEmpty()) {
            object.getCategories().addAll(categories);
        } else if (fallbackToBase) {
            log.info("No valid category, adding base category to post");
            object.getCategories().add(categoryService.findOrCreateBaseCategory());
        }
    }
}
