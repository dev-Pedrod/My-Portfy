package com.myportfy.account.application;

import static com.myportfy.account.domain.Role.ADMIN;
import static java.time.LocalDateTime.now;
import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.api.request.UserMeUpdateRequest;
import com.myportfy.account.api.response.UserMeResponse;
import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.User;
import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.authentication.application.UserPrincipal;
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

    public UserService(
            UserRepository userRepository,
            PostRepository postRepository,
            BCryptPasswordEncoder bCryptPasswordEncoder,
            ApplicationEventPublisher eventPublisher,
            CurrentUserProvider currentUser,
            SearchUsers searchUsers,
            AuthorCacheEviction cacheEviction,
            RefreshTokenService refreshTokens,
            TokenVersionRegistry tokenVersions) {
        this.tokenVersions = tokenVersions;
        this.refreshTokens = refreshTokens;
        this.currentUser = currentUser;
        this.searchUsers = searchUsers;
        this.cacheEviction = cacheEviction;
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.bCryptPasswordEncoder = bCryptPasswordEncoder;
        this.eventPublisher = eventPublisher;
    }

    /** GET /users/me: 1 projecao (a autenticacao nao le mais o banco). */
    @Transactional(readOnly = true)
    public UserMeResponse me() {
        Long id = currentUser.id();
        return userRepository.findMeById(id).orElseThrow(() -> new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
    }

    /**
     * GET /users/{id} em 1 projecao, sem serializar a entidade: com
     * open-in-view desligado, roles LAZY estourava
     * LazyInitializationException na serializacao (login pos-autenticacao).
     * Dono/admin recebe os dados da conta; os demais, so o DTO publico
     * (sem e-mail nem roles).
     */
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
     * desfaz o cadastro. Retorna se a confirmação foi enviada de
     * verdade (ver UserService.create).
     */
    public boolean create(User object) {
        object.setId(null);
        object.setPassword(bCryptPasswordEncoder.encode(object.getPassword()));
        object.setCreatedAt(now());
        // Sem foto padrão fixa: fica null e o front mostra o avatar
        // conforme o gênero (UserResponse.gender).
        object.setProfilePictureURL(null);
        userRepository.saveAndFlush(object);
        log.info("New user created: {}", object.getUsername());
        // Efeito colateral via evento de domínio: o listener de e-mail
        // roda síncrono e marca se a confirmação saiu de verdade.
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
        // Exclusao derruba as sessoes: refresh revogado nao volta nem
        // apos reativacao, e o access JWT anterior (claim tv antiga)
        // deixa de autenticar na hora, sem esperar a expiracao.
        refreshTokens.revokeAllForUser(user.getId());
        tokenVersions.bump(user.getId(), user.getTokenVersion());
        // Sem invalidar, o portfolio publico e o feed continuariam
        // servindo o autor do cache ate o TTL expirar.
        evictAuthor(user);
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

    @Transactional(propagation = REQUIRED)
    public User updateCurrentUserProfile(UserMeUpdateRequest object) {
        User user = findById(currentUser.id());
        user.setFullName(object.getFullName().trim());
        if (object.getBirthDate() != null) {
            user.setBirthDate(object.getBirthDate());
        }
        if (object.getGender() != null) {
            user.setGender(object.getGender());
        }
        if (object.getShowInteractions() != null) {
            user.setShowInteractions(object.getShowInteractions());
        }
        if (object.getBiography() != null) {
            user.setBiography(object.getBiography().trim());
        }
        if (object.getUsername() != null && !object.getUsername().equalsIgnoreCase(user.getUsername())) {
            User taken =
                    userRepository.findByUsernameIgnoreCase(object.getUsername().trim());
            if (taken != null && !taken.getId().equals(user.getId())) {
                throw new com.myportfy.shared.domain.ProfileUpdateException(
                        org.springframework.http.HttpStatus.CONFLICT,
                        "USERNAME_TAKEN",
                        "Este nome de usuário já está em uso.");
            }
            user.setUsername(object.getUsername().trim());
        }
        if (object.getEmail() != null && !object.getEmail().equalsIgnoreCase(user.getEmail())) {
            if (Boolean.TRUE.equals(user.getIsEmailEnabled())) {
                throw new com.myportfy.shared.domain.ProfileUpdateException(
                        org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                        "EMAIL_CONFIRMED_IMMUTABLE",
                        "O e-mail confirmado não pode ser alterado.");
            }
            User taken = userRepository.findByEmailIgnoreCase(object.getEmail().trim());
            if (taken != null && !taken.getId().equals(user.getId())) {
                throw new com.myportfy.shared.domain.ProfileUpdateException(
                        org.springframework.http.HttpStatus.CONFLICT, "EMAIL_TAKEN", "Este e-mail já está em uso.");
            }
            user.setEmail(object.getEmail().trim());
        }
        user.setUpdatedAt(now());
        log.info("Updating own profile, id: {}", user.getId());
        User saved = userRepository.saveAndFlush(user);
        evictAuthor(saved);
        return saved;
    }

    public java.util.Map<Long, UserResponse> authorProjections(java.util.Collection<Long> userIds) {
        return searchUsers.authorProjections(userIds);
    }

    private void evictAuthor(User user) {
        cacheEviction.evictAuthor(user);
    }

    public void enableUser(Long id) {
        log.info("Enable email for user with id: {}", id);
        userRepository.enableEmail(id);
    }

    @Transactional(readOnly = true)
    public boolean isDisabledAccount(String email) {
        return email != null && userRepository.existsDisabledByEmailIgnoreCase(email.trim());
    }

    public void reactivateUser(String email) {
        log.info("Reactivate user requested");
        userRepository.reactivateUser(email);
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
        return new UserPrincipal(
                user.getId(), user.getUsername(), user.getPassword(), user.getRoles(), user.getTokenVersion());
    }
}
