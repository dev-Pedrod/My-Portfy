package com.myportfy.content.application;
import com.myportfy.media.domain.Email;

import com.myportfy.content.api.PostMapper;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.api.UserPrincipal;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.api.CachedFeedPage;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import java.time.Duration;
import org.springframework.data.domain.PageImpl;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.content.application.CategoryService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.richtext.RichTextSanitizer;
import com.myportfy.shared.domain.EmailNotConfirmedException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.shared.application.FillNullProperty;
import com.myportfy.media.application.ImageUtils;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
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

    private final String POST_NOT_FOUND_MESSAGE = "Nenhuma postagem encontrada...";
    private final String CREATE_AUTHORIZARTION_EXCEPTION_MESSAGE = "Você precisa confirmar seu e-mail para fazer postagens.";
    private final String DELETE_AUTHORIZARTION_EXCEPTION_MESSAGE = "Você não pode deletar a postagem de outras pessoas...";
    private final String UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE = "Você não pode alterar a postagem de outras pessoas...";

    private final PostRepository postRepository;
    private final PostReactionRepository postReactionRepository;
    private final UserService userService;
    private final CategoryService categoryService;
    private final ImageStorageService imageStorageService;

    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;

    public PostService(PostRepository postRepository, PostReactionRepository postReactionRepository, UserService userService, CategoryService categoryService, ImageStorageService imageStorageService, CurrentUserProvider currentUser, DistributedCache cache) {
        this.cache = cache;
        this.currentUser = currentUser;
        this.postRepository = postRepository;
        this.postReactionRepository = postReactionRepository;
        this.userService = userService;
        this.categoryService = categoryService;
        this.imageStorageService = imageStorageService;
    }

    @Transactional(readOnly = true)
    public Page<PostGetDto> findAll(Pageable pageable) {
        return findAll(pageable, null, null, null);
    }

    @Transactional(readOnly = true)
    public Page<PostGetDto> findAll(Pageable pageable, String search, Long categoryId, String categoryName) {
        // Feed público: a primeira página é a leitura mais quente e a
        // página base (sem dado personalizado) fica 60s no cache
        // distribuído, valendo para anônimo e logado. Para logado,
        // reactedByMe/myReactionType são mesclados por cima com 1 query
        // indexada, sem furar o cache nem vazar reação entre usuários.
        if (pageable.getPageNumber() == 0) {
            String key = "content:feed:public:" + pageable.getPageSize() + ":" + pageable.getSort()
                    + ":" + normalizeSearch(search) + ":" + categoryId + ":"
                    + normalizeCategoryName(categoryName);
            CachedFeedPage cached = cache.getOrLoad(key, Duration.ofSeconds(60), CachedFeedPage.class,
                    () -> {
                        Page<PostGetDto> page = loadFeed(pageable, search, categoryId, categoryName);
                        return new CachedFeedPage(page.getContent(), page.getTotalElements());
                    });
            return new PageImpl<>(withMyReactions(cached.content()), pageable, cached.totalElements());
        }
        Page<PostGetDto> page = loadFeed(pageable, search, categoryId, categoryName);
        return new PageImpl<>(withMyReactions(page.getContent()), pageable, page.getTotalElements());
    }

    /** Página base do feed: nunca carrega reactedByMe (é o que vai ao cache). */
    private Page<PostGetDto> loadFeed(Pageable pageable, String search, Long categoryId, String categoryName) {
        log.info("Fetching posts (search={}, categoryId={}, category={})", search, categoryId, categoryName);
        Page<Post> posts = postRepository.findAll(
                feedSpecification(normalizeSearch(search), categoryId,
                        normalizeCategoryName(categoryName)), pageable);
        if (!posts.isEmpty()) {
            // Inicializa as categorias da página (evita N+1/lazy fora da tx).
            postRepository.findAllPosts(posts.stream().collect(Collectors.toList()));
        }
        // Autores da página em 1 query de projeção (sem select por autor,
        // independente de quantos autores distintos a página tem). A
        // página base continua sem reactedByMe: é o que vai ao cache.
        java.util.Map<Long, com.myportfy.identity.api.UserGetDto> authors =
                userService.authorProjections(posts.stream()
                        .map(PostService::authorId)
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toSet()));
        return posts.map(post ->
                PostMapper.toDto(post, authors.get(authorId(post))));
    }

    private static Long authorId(Post post) {
        return post.getAuthor() == null ? null : post.getAuthor().getId();
    }

    /**
     * Mescla reactedByMe/myReactionType do usuário logado sobre a página
     * base (1 query indexada para a página inteira). Anônimo recebe a
     * página como está (reactedByMe=false). Logado recebe cópias, para
     * nunca mutar os DTOs que estão (ou vão) para o cache compartilhado.
     */
    private List<PostGetDto> withMyReactions(List<PostGetDto> base) {
        Long userId = currentUser.id();
        if (userId == null || base.isEmpty()) {
            return base;
        }
        java.util.Map<Long, ReactionType> mine = postReactionRepository.findMyReactions(
                userId,
                base.stream().map(PostGetDto::getId).collect(Collectors.toList()))
                .stream().collect(Collectors.toMap(
                        row -> (Long) row[0], row -> (ReactionType) row[1]));
        return base.stream().map(dto -> {
            PostGetDto copy = copyOf(dto);
            ReactionType type = mine.get(dto.getId());
            copy.setReactedByMe(type != null);
            copy.setMyReactionType(type == null ? null : type.name());
            return copy;
        }).collect(Collectors.toList());
    }

    private PostGetDto copyOf(PostGetDto dto) {
        PostGetDto copy = new PostGetDto();
        copy.setId(dto.getId());
        copy.setCreatedAt(dto.getCreatedAt());
        copy.setUpdatedAt(dto.getUpdatedAt());
        copy.setDisabledAt(dto.getDisabledAt());
        copy.setTitle(dto.getTitle());
        copy.setContent(dto.getContent());
        copy.setDescription(dto.getDescription());
        copy.setImageURL(dto.getImageURL());
        copy.setAuthor(dto.getAuthor());
        copy.setCategories(dto.getCategories());
        copy.setReactionCount(dto.getReactionCount());
        copy.setCommentCount(dto.getCommentCount());
        return copy;
    }

    /**
     * Filtros do feed montados dinamicamente: predicados só entram na
     * consulta quando o filtro está ativo. Isso evita parâmetros nulos
     * em JPQL (frágeis no PostgreSQL) e JOIN/DISTINCT desnecessários na
     * listagem sem categoria.
     */
    private Specification<Post> feedSpecification(String search, Long categoryId,
                                                  String categoryName) {
        return (root, query, criteriaBuilder) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            if (search != null) {
                String pattern = "%" + search + "%";
                predicates.add(criteriaBuilder.or(
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("title")), pattern, '\\'),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("content")), pattern, '\\'),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("description")), pattern, '\\')));
            }
            if (categoryId != null || categoryName != null) {
                var category = root.join("categories");
                query.distinct(true);
                if (categoryId != null) {
                    predicates.add(criteriaBuilder.equal(category.get("id"), categoryId));
                }
                if (categoryName != null) {
                    predicates.add(criteriaBuilder.equal(
                            criteriaBuilder.lower(category.get("name")), categoryName));
                }
            }
            return criteriaBuilder.and(predicates.toArray(
                    jakarta.persistence.criteria.Predicate[]::new));
        };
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
        addCategoriesToPost(object, categoriesId, true);

        User author = userService.findById(currentUser.id());
        if (!Boolean.TRUE.equals(author.getIsEmailEnabled())) {
            log.error("Email not confirmed for user {} on create post", author.getUsername());
            // 403 com code EMAIL_NOT_CONFIRMED: o front mantém a sessão e
            // oferece o reenvio, sem confundir com sessão inválida.
            throw new EmailNotConfirmedException(CREATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        clearProps(object);

        object.setCreatedAt(now());
        object.setAuthor(author);
        object.setId(null);
        postRepository.saveAndFlush(object);
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        log.info("New post by {} created. id: {}", author.getUsername(), object.getId());
    }


    @Transactional
    public Post update(Post object, Set<Long> categoriesId) {
        Post updateObject = findById(object.getId());
        LocalDateTime createAt = updateObject.getCreatedAt();

        // Checagem de autoria antes de qualquer mutacao da entidade.
        UserPrincipal user = currentUser.principal();
        if (!user.hasRole(ADMIN) && !updateObject.getAuthor().getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on update post", user.getUsername());
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }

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
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        Post post = findById(id);
        UserPrincipal user = currentUser.principal();
        if (!user.hasRole(ADMIN) && !post.getAuthor().getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on delete post", user.getUsername());
            throw new AuthorizationException(DELETE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        if (post.getImageURL() != null) {
            deleteImage(post, user.getId());
        }
        log.info("post {} deleted by {}", post.getId(), user.getUsername());
        postRepository.deleteById(id);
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

    @Transactional(readOnly = true)
    public List<PostGetDto> findByTitle(String title) {
        List<Post> object = postRepository.findByTitleContainingIgnoreCase(title);
        log.info("Fetching post by title: {}", title);
        if (object.isEmpty()) {
            log.error("Post with title: {} not found", title);
            throw new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
        }
        return toDtos(object);
    }

    @Transactional(readOnly = true)
    public List<PostGetDto> findByAuthor(Long idAuthor) {
        List<Post> object = postRepository.findByAuthor(idAuthor);
        log.info("Fetching post by author id: {}", idAuthor);
        if (object.isEmpty()) {
            log.error("Post with author id: {} not found", idAuthor);
            throw new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
        }
        return toDtos(object);
    }

    @Transactional(readOnly = true)
    public List<PostGetDto> findByContent(String content) {
        List<Post> object = postRepository.findByContentContainingIgnoreCase(content);
        log.info("Fetching post by content: {}", content);
        if (object.isEmpty()) {
            log.error("Post with content: {} not found", content);
            throw new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
        }
        return toDtos(object);
    }

    @Transactional
    public URI uploadImage(BufferedImage image, Post post, String fileName, Long userLoggedInId) {
        if (!post.getAuthor().getId().equals(userLoggedInId)) {
            log.error("Authorization exception for user {} on delete post", userLoggedInId);
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        URI uri = imageStorageService.uploadFile(
                ImageUtils.getInputStream(image, "jpg"),
                fileName,
                "image");

        if (post.getImageURL() != null) {
            deleteImage(post, userLoggedInId);
        }
        post.setImageURL(uri.toString());
        postRepository.saveAndFlush(post);
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        log.info("Image added to post: {}", post.getId());
        return uri;
    }

    @Transactional
    public void deleteImage(Post post, Long userLoggedInId) {
        User user = userService.findById(userLoggedInId);

        if (!user.getRoles().contains(ADMIN) && !post.getAuthor().getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on delete image from post", userLoggedInId);
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }

        // URL inteira: cada provedor extrai sua chave/public_id dela
        // (o antigo substring dos últimos 41 chars só servia pro S3).
        imageStorageService.deletePicture(post.getImageURL());
        post.setImageURL(null);
        postRepository.saveAndFlush(post);
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
        log.info("Image deleted from post: {}", post.getId());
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
    private void addCategoriesToPost(Post object, Set<Long> categoriesId, boolean fallbackToBase) {
        Set<Long> ids = categoriesId == null ? Set.of() : categoriesId;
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
