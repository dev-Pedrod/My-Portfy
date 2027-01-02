package com.myportfy.account.application;

import static com.myportfy.account.domain.Role.ADMIN;
import static java.time.LocalDateTime.now;
import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.api.request.UserMeUpdateRequest;
import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.api.response.UserMeResponse;
import com.myportfy.account.domain.AccountDeletedEvent;
import com.myportfy.account.domain.AccountReactivatedEvent;
import com.myportfy.account.domain.User;
import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.content.application.PostViewTracker;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class UserService implements org.springframework.security.core.userdetails.UserDetailsService {

    private static final String USER_NOT_FOUND_MESSAGE = "Não encontrei nenhum usuário..";
    private static final String AUTHORIZARTION_EXCEPTION_MESSAGE = "Acesso não autorizado.";

    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final BCryptPasswordEncoder bCryptPasswordEncoder;
    private final ApplicationEventPublisher eventPublisher;
    private final CurrentUserProvider currentUser;
    private final SearchUsers searchUsers;
    private final AuthorCacheEviction cacheEviction;
    private final RefreshTokenService refreshTokens;
    private final TokenVersionRegistry tokenVersions;
    private final ProfileUpdater profileUpdater;
    private final PostViewTracker views;
    private final com.myportfy.account.infrastructure.ConfirmationTokenRepository confirmationTokens;

    public UserService(
            UserRepository userRepository,
            PostRepository postRepository,
            BCryptPasswordEncoder bCryptPasswordEncoder,
            ApplicationEventPublisher eventPublisher,
            CurrentUserProvider currentUser,
            SearchUsers searchUsers,
            AuthorCacheEviction cacheEviction,
            RefreshTokenService refreshTokens,
            TokenVersionRegistry tokenVersions,
            ProfileUpdater profileUpdater,
            PostViewTracker views,
            com.myportfy.account.infrastructure.ConfirmationTokenRepository confirmationTokens) {
        this.tokenVersions = tokenVersions;
        this.refreshTokens = refreshTokens;
        this.currentUser = currentUser;
        this.searchUsers = searchUsers;
        this.cacheEviction = cacheEviction;
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.bCryptPasswordEncoder = bCryptPasswordEncoder;
        this.eventPublisher = eventPublisher;
        this.profileUpdater = profileUpdater;
        this.views = views;
        this.confirmationTokens = confirmationTokens;
    }

    /** GET /users/me: 1 projecao (a autenticacao nao le mais o banco). */
    @Transactional(readOnly = true)
    public UserMeResponse me() {
        Long id = currentUser.id();
        UserMeResponse me =
                userRepository.findMeById(id).orElseThrow(() -> new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
        fillEmailChangeStep(id, me);
        return me;
    }

    /**
     * Etapa da troca de e-mail pendente (#1057) para as
     * Configurações exibirem: conta não confirmada está sempre
     * na confirmação do novo; conta confirmada está na liberação
     * até existir um token de confirmação pendente (emitido na
     * liberação), quando passa à confirmação. A leitura extra na
     * tabela de tokens só acontece com troca pendente.
     */
    private void fillEmailChangeStep(Long id, UserMeResponse me) {
        if (me.getPendingEmail() == null) {
            return;
        }
        if (!Boolean.TRUE.equals(me.getEmailConfirmed())) {
            me.setEmailChangeStep(com.myportfy.account.domain.EmailChangeStep.AWAITING_CONFIRMATION);
            return;
        }
        boolean confirmationSent = confirmationTokens.existsByUserIdAndPurposeAndConfirmedAtIsNullAndExpiresAtAfter(
                id, com.myportfy.account.domain.TokenPurpose.EMAIL_CHANGE_CONFIRMATION, now());
        me.setEmailChangeStep(
                confirmationSent
                        ? com.myportfy.account.domain.EmailChangeStep.AWAITING_CONFIRMATION
                        : com.myportfy.account.domain.EmailChangeStep.AWAITING_RELEASE);
    }

    /**
     * GET /users/{id} em 1 projecao, sem serializar a entidade: com
     * open-in-view desligado, roles LAZY estourava
     * LazyInitializationException na serializacao (login pos-autenticacao).
     * Dono/admin recebe os dados da conta; os demais, so o DTO publico
     * (sem e-mail nem roles).
     */
    /**
     * Resolve o identificador da rota de leitura: o formato público é o
     * publicId (UUID, #567); o numérico segue aceito como compatibilidade
     * interna. Identificador desconhecido ou mal formado é 404.
     */
    @Transactional(readOnly = true)
    public Long resolveUserId(String raw) {
        try {
            return userRepository
                    .findByPublicId(java.util.UUID.fromString(raw))
                    .map(User::getId)
                    .orElseThrow(() -> new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
        } catch (IllegalArgumentException notUuid) {
            throw new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        }
    }

    @Transactional(readOnly = true)
    public Object getById(Long id) {
        UserPrincipal principal = currentUser.principal();
        boolean ownOrAdmin = principal != null && (id.equals(principal.getId()) || principal.hasRole(ADMIN));
        if (ownOrAdmin) {
            return userRepository.findMeById(id).orElseThrow(() -> new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
        }
        return userRepository.findAuthorProjections(List.of(id)).stream()
                .findFirst()
                .orElseThrow(() -> new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
    }

    /**
     * Autor com lock pessimista na linha: serializa contar+inserir
     * das cotas de conteúdo por conta (criações concorrentes não
     * furam o teto lendo a mesma contagem). Chamar dentro da
     * transação da escrita; o lock cai no commit.
     */
    @Transactional
    public User findByIdForUpdate(Long id) {
        return userRepository
                .findByIdForUpdate(id)
                .orElseThrow(() -> new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
    }

    @Transactional(readOnly = true)
    public User findById(Long id) {
        Optional<User> object = userRepository.findById(id);
        log.info("Fetching user by id: {}", id);
        return object.orElseThrow(() -> {
            log.error("User with id: {} not found", id);
            return new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        });
    }

    /**
     * Sem @Transactional de propósito: o saveAndFlush commita o usuário
     * antes do e-mail, então uma falha no provedor de e-mail nunca
     * desfaz o cadastro. Retorna se a confirmação foi despachada para
     * um provedor que entrega a qualquer destinatário (#1188): o envio
     * em si é assíncrono e a resposta não espera o provedor.
     */
    public boolean create(User object) {
        object.setId(null);
        object.setPassword(bCryptPasswordEncoder.encode(object.getPassword()));
        object.setCreatedAt(now());
        // Sem foto padrão fixa: fica null e o front mostra a
        // escolha de avatar da conta ou o padrão, a bolinha
        // (#1166).
        object.setProfilePictureURL(null);
        userRepository.saveAndFlush(object);
        log.info("New user created: {}", object.getUsername());
        // Efeito colateral via evento de domínio: o listener despacha
        // o e-mail de forma assíncrona e marca a capacidade de entrega.
        UserRegisteredEvent event = new UserRegisteredEvent(object);
        eventPublisher.publishEvent(event);
        return event.isConfirmationEmailSent();
    }

    @Transactional(propagation = REQUIRED)
    public void delete(Long id) {
        UserPrincipal userPrincipal = currentUser.principal();
        if (!userPrincipal.hasRole(ADMIN) && !id.equals(userPrincipal.getId())) {
            log.error("Authorization exception for user {} on delete user by id {}", userPrincipal.getUsername(), id);
            throw new AuthorizationException(AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        User user = findById(id);
        postRepository.deleteAll(user.getPosts());
        user.getPosts().clear();
        user.setDisabledAt(now());
        user.setTokenVersion(user.getTokenVersion() + 1);
        log.info("Deactivating user, id: {}", id);
        userRepository.saveAndFlush(user);
        // Desativar reverte o engajamento da conta nos posts de
        // outros (#833): contadores e score param de contá-la na
        // mesma transação — a volta dentro da janela restaura. O
        // restante (reações em comentários) reverte no listener do
        // evento de exclusão, no módulo dono daquele contador.
        views.reverseContributions(user.getId());
        // Exclusao derruba as sessoes: refresh revogado nao volta nem
        // apos reativacao, e o access JWT anterior (claim tv antiga)
        // deixa de autenticar na hora, sem esperar a expiracao.
        refreshTokens.revokeAllForUser(user.getId());
        tokenVersions.bump(user.getId(), user.getTokenVersion());
        // Sem invalidar, o portfolio publico e o feed continuariam
        // servindo o autor do cache ate o TTL expirar.
        evictAuthor(user);
        // O aviso da janela de 30 dias (#763) sai por listener, como o
        // e-mail de confirmacao do cadastro.
        eventPublisher.publishEvent(new AccountDeletedEvent(user.getId(), user.getEmail(), user.getUsername()));
    }

    /** Janela de retorno da conta excluida (#763): 30 dias do disabledAt. */
    public static final int REACTIVATION_WINDOW_DAYS = 30;

    /**
     * Username da conta desativada naquele e-mail ainda dentro da
     * janela de retorno (#763); vazio fora dela ou sem conta. E a
     * unica porta do pedido de reativacao: quem chama nao distingue
     * os casos vazios (anti-enumeracao fica no caso de uso).
     */
    @Transactional(readOnly = true)
    public java.util.Optional<String> disabledUsernameWithinWindow(String email) {
        if (email == null) {
            return java.util.Optional.empty();
        }
        return userRepository.findDisabledUsernameWithinWindow(email.trim(), now().minusDays(REACTIVATION_WINDOW_DAYS));
    }

    /**
     * Volta da exclusao (#763): limpa o disabledAt; sessoes nao voltam.
     * A restauração do engajamento (#833) só roda na transição real —
     * a leitura nativa diz se a conta está de fato desativada (conta
     * ativa ou inexistente segue o no-op de hoje) — e recomputa das
     * linhas vigentes dentro da transação de quem chamou (o token).
     */
    public void reactivateUser(String email) {
        log.info("Reactivate user requested");
        java.util.Optional<Long> disabledId = userRepository.findDisabledIdByEmailIgnoreCase(email);
        disabledId.ifPresent(views::restoreContributions);
        userRepository.reactivateByEmail(email);
        disabledId.ifPresent(id -> eventPublisher.publishEvent(new AccountReactivatedEvent(id)));
    }

    /**
     * Conta desativada (na janela da #763)? Leitura nativa: a
     * restrição da entidade esconde desativados das cargas JPA —
     * quem pergunta por um autor de conteúdo não o carrega (#833).
     */
    @Transactional(readOnly = true)
    public boolean isDisabled(Long userId) {
        return userId != null && userRepository.existsDisabledById(userId);
    }

    @Transactional(readOnly = true)
    public User findByEmailIgnoreCase(String email) {
        log.info("Fetching user by email");
        User user = userRepository.findByEmailIgnoreCase(email);
        if (user == null) {
            log.error("User by email not found");
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este e-mail");
        }
        return user;
    }

    public void isCurrentUserLoggedIn(Long id) {
        if (currentUser.principal() == null) {
            throw new AuthorizationException(AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
    }

    public User updateCurrentUserProfile(UserMeUpdateRequest object) {
        return profileUpdater.updateCurrentUserProfile(object);
    }

    public java.util.Map<Long, AuthorResponse> authorProjections(java.util.Collection<Long> userIds) {
        return searchUsers.authorProjections(userIds);
    }

    private void evictAuthor(User user) {
        cacheEviction.evictAuthor(user);
    }

    public void enableUser(Long id) {
        log.info("Enable email for user with id: {}", id);
        userRepository.enableEmail(id);
    }

    // UserDetailsService
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        // O identificador do login pode ser o nome de usuário ou o e-mail.
        // findWithRoles*: roles são LAZY e este método roda fora de
        // transação (filtro JWT/login), então a coleção precisa vir
        // inicializada da query para o UserPrincipal montar as authorities.
        String identifier = username == null ? "" : username.trim();
        User user = userRepository.findWithRolesByUsernameIgnoreCase(identifier);
        if (user == null) {
            user = userRepository.findWithRolesByEmailIgnoreCase(identifier);
        }
        if (user == null) {
            log.error("Username not found");
            throw new UsernameNotFoundException("Username não encontrado: " + identifier);
        }
        UserPrincipal principal = new UserPrincipal(
                user.getId(), user.getUsername(), user.getPassword(), user.getRoles(), user.getTokenVersion());
        principal.setEmailConfirmed(Boolean.TRUE.equals(user.getIsEmailEnabled()));
        return principal;
    }
}
