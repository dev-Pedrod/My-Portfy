package com.myportfy.content.application;

import static com.myportfy.account.domain.Role.ADMIN;
import static java.time.LocalDateTime.now;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.content.api.response.MinePostResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.PostCreatedEvent;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageDelivery;
import com.myportfy.platform.infrastructure.config.ContentQuotaProperties;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.shared.domain.EditConflictException;
import com.myportfy.shared.domain.EmailNotConfirmedException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.social.application.UserActivityService;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Criação, edição, exclusão e listagem dos próprios posts. Montagem
 * de DTOs, invalidação de cache e menções moram nos colaboradores
 * {@link PostResponses}, {@link PostCacheEviction} e
 * {@link PostMentionNotifier}.
 */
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
    private final CategoryService categoryService;
    private final ImageCleanupService imageCleanup;
    private final CurrentUserProvider currentUser;
    private final ContentQuotaProperties quotas;
    private final ApplicationEventPublisher events;
    private final UserActivityService activities;
    private final PostResponses responses;
    private final PostCacheEviction cacheEviction;
    private final PostMentionNotifier mentionNotifier;
    private final ConfirmedUser confirmedUser;

    public PublishPost(
            PostRepository postRepository,
            UserService userService,
            CategoryService categoryService,
            ImageCleanupService imageCleanup,
            CurrentUserProvider currentUser,
            ApplicationEventPublisher events,
            ContentQuotaProperties quotas,
            UserActivityService activities,
            PostResponses responses,
            PostCacheEviction cacheEviction,
            PostMentionNotifier mentionNotifier,
            ConfirmedUser confirmedUser) {
        this.postRepository = postRepository;
        this.userService = userService;
        this.categoryService = categoryService;
        this.imageCleanup = imageCleanup;
        this.currentUser = currentUser;
        this.events = events;
        this.quotas = quotas;
        this.activities = activities;
        this.responses = responses;
        this.cacheEviction = cacheEviction;
        this.mentionNotifier = mentionNotifier;
        this.confirmedUser = confirmedUser;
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
        mentionNotifier.notifyMentions(object, author.getId());
        cacheEviction.evictPublicViews();
        log.info("New post by {} created. id: {}", author.getUsername(), object.getId());
    }

    @Transactional
    public PostResponse update(Post object, Set<Long> categoriesId, boolean viewCountVisibilityOverridePresent) {
        // Editar é escrita (#1120): a mesma trava da criação —
        // sem e-mail confirmado, 403 EMAIL_NOT_CONFIRMED.
        confirmedUser.require();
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

        // Locking otimista (#665): a tela mandou a versão que
        // carregou; se o post mudou desde então, 409 sem tocar em
        // nada. Sem versão no request (front antigo), quem protege
        // é o @Version da entidade no flush.
        if (object.getVersion() != null && !object.getVersion().equals(updateObject.getVersion())) {
            log.warn("Stale edit on post {} by {}", updateObject.getId(), user.getUsername());
            throw new EditConflictException();
        }

        PostPreparation.normalizeContent(object);
        // Invariante (#1042): a edição não pode deixar o post
        // totalmente vazio — sem título, sem texto e sem foto é
        // 422. A foto conferida é a que já está no post (as
        // chamadas de imagem são separadas e têm a guarda delas).
        PostPreparation.requireNotEmpty(object.getTitle(), object.getContent(), updateObject.getImageURL() != null);
        PostPreparation.addCategories(categoryService, object, categoriesId, false);

        if (object.getCategories().isEmpty()) {
            object.setCategories(updateObject.getCategories());
        }

        // Fora da cópia (#665): a version do request é só a
        // expectativa da tela — copiar para a entidade gerenciada
        // desligaria a comparação do @Version no flush. E os
        // contadores são mantidos pelas features de interação,
        // nunca pelo update do post: as colunas são updatable=false
        // e a escrita delas é só o update atômico dos repositórios.
        // O override de visualizações (#852) também fica fora: ele
        // aplica abaixo, porque o null dele é um valor (voltar a
        // seguir a conta), não ausência.
        FillNullProperty.copyNonNullProperties(
                object, updateObject, "version", "reactionCount", "commentCount", "viewCountVisibilityOverride");

        // Conteúdo fora da cópia (#1042): a edição é full-state e
        // esvaziar o texto é um valor (post só com foto), não
        // ausência — a cópia por não-nulos nunca gravaria o null
        // normalizado, e o texto antigo sobreviveria à edição.
        updateObject.setContent(object.getContent());

        // Override presente no corpo aplica como veio — inclusive
        // null explícito, que limpa a exceção; ausente, mantém.
        if (viewCountVisibilityOverridePresent) {
            updateObject.setViewCountVisibilityOverride(object.getViewCountVisibilityOverride());
        }

        updateObject.setCreatedAt(createAt);
        updateObject.setUpdatedAt(now());
        log.info("Post {} updated by {}", updateObject.getId(), user.getUsername());
        Post saved = postRepository.save(updateObject);
        mentionNotifier.notifyMentions(saved, user.getId());
        cacheEviction.evictPublicViews();
        // DTO montado na transacao: devolver a entidade serializava
        // author/categories LAZY sem sessao (open-in-view desligado).
        PostResponse response = responses.toResponses(List.of(saved)).get(0);
        // A tela de edição precisa da versão nova para o próximo save.
        response.setVersion(saved.getVersion());
        return response;
    }

    @Transactional
    public void delete(Long id) {
        // Apagar é escrita (#1120): sem e-mail confirmado, 403
        // EMAIL_NOT_CONFIRMED, como nas demais escritas.
        confirmedUser.require();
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
        cacheEviction.evictPublicViews();
    }

    /** Posts do usuário logado (seletor de destaques do portfólio), recentes primeiro. */
    @Transactional(readOnly = true)
    public List<MinePostResponse> findMine(String search) {
        String term = search == null ? "" : search.trim().toLowerCase();
        String pattern = term.isEmpty()
                ? ""
                : "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        // Capa derivada para a superfície de lista (#1093), como no feed.
        return postRepository
                .findMine(currentUser.id(), pattern, org.springframework.data.domain.PageRequest.of(0, 50))
                .stream()
                .map(post -> new MinePostResponse(
                        post.publicId(),
                        post.title(),
                        post.content(),
                        ImageDelivery.derive(post.imageURL(), ImageDelivery.Surface.FEED),
                        post.reactionCount(),
                        post.commentCount()))
                .toList();
    }

    private Post findById(Long id) {
        return postRepository.findById(id).orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
    }
}
