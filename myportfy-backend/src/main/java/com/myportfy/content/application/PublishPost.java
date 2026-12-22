package com.myportfy.content.application;

import static com.myportfy.account.domain.Role.ADMIN;
import static java.time.LocalDateTime.now;

import com.myportfy.account.application.MentionResolver;
import com.myportfy.account.application.SearchUsers;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.content.api.response.PostMapper;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.PostCreatedEvent;
import com.myportfy.content.domain.RichTextSanitizer;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.UserMentionedEvent;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.platform.infrastructure.config.ContentQuotaProperties;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.shared.domain.EmailNotConfirmedException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Criação, edição, exclusão e listagem dos próprios posts. */
@Service
@Slf4j
public class PublishPost {

    static final int MAX_CATEGORIES = 10;

    private static final String POST_NOT_FOUND_MESSAGE = "Nenhuma postagem encontrada...";
    private static final String CREATE_AUTHORIZARTION_EXCEPTION_MESSAGE =
            "Você precisa confirmar seu e-mail para fazer postagens.";
    private static final String DELETE_AUTHORIZARTION_EXCEPTION_MESSAGE =
            "Você não pode deletar a postagem de outras pessoas...";
    private static final String UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE =
            "Você não pode alterar a postagem de outras pessoas...";

    private final PostRepository postRepository;
    private final UserService userService;
    private final SearchUsers searchUsers;
    private final CategoryService categoryService;
    private final ImageCleanupService imageCleanup;
    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final MentionResolver mentions;
    private final ContentQuotaProperties quotas;
    private final ApplicationEventPublisher events;
    private final com.myportfy.social.application.UserActivityService activities;

    public PublishPost(
            PostRepository postRepository,
            UserService userService,
            SearchUsers searchUsers,
            CategoryService categoryService,
            ImageCleanupService imageCleanup,
            CurrentUserProvider currentUser,
            DistributedCache cache,
            MentionResolver mentions,
            ApplicationEventPublisher events,
            ContentQuotaProperties quotas,
            com.myportfy.social.application.UserActivityService activities) {
        this.postRepository = postRepository;
        this.userService = userService;
        this.searchUsers = searchUsers;
        this.categoryService = categoryService;
        this.imageCleanup = imageCleanup;
        this.currentUser = currentUser;
        this.cache = cache;
        this.mentions = mentions;
        this.events = events;
        this.quotas = quotas;
        this.activities = activities;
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
        if (postRepository.countByAuthorIdAndCreatedAtAfter(author.getId(), now().minusDays(1)) >= quotas.postsPerDay())
            throw new ContentQuotaExceededException("Limite diário de publicações atingido. Tente novamente amanhã.");
        PostPreparation.normalizeContent(object);
        PostPreparation.addCategories(categoryService, object, categoriesId, true);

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
    public PostResponse update(Post object, Set<Long> categoriesId) {
        Post updateObject = findById(object.getId());
        LocalDateTime createAt = updateObject.getCreatedAt();

        UserPrincipal user = currentUser.principal();
        PostVisibility.requireNotHiddenFromStranger(updateObject, user.getId(), user.hasRole(ADMIN));
        // Checagem de autoria antes de qualquer mutacao da entidade.
        if (!user.hasRole(ADMIN) && !updateObject.getAuthor().getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on update post", user.getUsername());
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        PostVisibility.requireNotHidden(updateObject, user.hasRole(ADMIN));

        PostPreparation.normalizeContent(object);
        PostPreparation.addCategories(categoryService, object, categoriesId, false);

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
        return toResponses(List.of(saved)).get(0);
    }

    @Transactional
    public void delete(Long id) {
        Post post = findById(id);
        UserPrincipal user = currentUser.principal();
        PostVisibility.requireNotHiddenFromStranger(post, user.getId(), user.hasRole(ADMIN));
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
    public List<PostResponse> findMine(String search) {
        String term = search == null ? "" : search.trim().toLowerCase();
        String pattern = term.isEmpty()
                ? ""
                : "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        List<Post> mine = postRepository.findMine(
                currentUser.id(), pattern, org.springframework.data.domain.PageRequest.of(0, 50));
        return toResponses(mine);
    }

    /**
     * Lista de posts -> DTOs sem N+1: categorias inicializadas em lote e
     * autores buscados numa projeção só, igual ao feed.
     */
    private List<PostResponse> toResponses(List<Post> posts) {
        if (posts.isEmpty()) {
            return List.of();
        }
        postRepository.findAllPosts(posts);
        java.util.Map<Long, com.myportfy.account.api.response.UserResponse> authors =
                searchUsers.authorProjections(posts.stream()
                        .map(PublishPost::authorId)
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toSet()));
        return posts.stream()
                .map(post -> PostMapper.toResponse(post, authors.get(authorId(post))))
                .toList();
    }

    /**
     * Resolve as categorias do post. Ids inexistentes sao ignorados
     * (findAllById so retorna os que existem). Sem nenhuma categoria valida:
     * na criacao usa a categoria base ("Geral", criada se nao existir) para
     * nunca bloquear o post; na edicao deixa vazio para manter as atuais.
     */
    private void notifyMentions(Post post, Long commentId, Long actorId) {
        List<Long> mentioned = mentions.mentionedIds(RichTextSanitizer.plainText(post.getContent()), actorId);
        if (!mentioned.isEmpty()) {
            events.publishEvent(new UserMentionedEvent(post.getId(), commentId, actorId, mentioned));
        }
    }

    private static Long authorId(Post post) {
        return post.getAuthor() == null ? null : post.getAuthor().getId();
    }

    private Post findById(Long id) {
        return postRepository.findById(id).orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
    }
}
