package com.myportfy.identity.application;
import com.myportfy.identity.api.Password;

import com.myportfy.identity.domain.User;
import com.myportfy.identity.domain.Role;
import com.myportfy.identity.api.PasswordDto;
import com.myportfy.identity.api.UserPrincipal;
import com.myportfy.identity.api.ChangePasswordDto;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.api.UserMeDto;
import com.myportfy.identity.api.UserMeUpdateDto;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.identity.infrastructure.UserRepository;
import com.myportfy.identity.domain.UserRegisteredEvent;
import org.springframework.context.ApplicationEventPublisher;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.InvalidCredentialsException;
import com.myportfy.shared.domain.InvalidPasswordException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.identity.application.PasswordValidator;
import com.myportfy.media.application.ImageUtils;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.image.BufferedImage;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import static com.myportfy.identity.domain.Role.ADMIN;
import static java.time.LocalDateTime.now;
import static org.springframework.transaction.annotation.Propagation.REQUIRED;

@Service
@Slf4j
public class UserService implements org.springframework.security.core.userdetails.UserDetailsService {

    private final String USER_NOT_FOUND_MESSAGE = "Não encontrei nenhum usuário..";
    /** Teto de página das buscas por prefixo: nunca mais de 20 por vez. */
    private static final int MAX_SEARCH_PAGE_SIZE = 20;
    private final String AUTHORIZARTION_EXCEPTION_MESSAGE = "Acesso não autorizado.";
    /** Avatar fixo gravado em cadastros antigos; não é mais aplicado
     *  a novos usuários (foto fica null e o front escolhe pelo gênero).
     *  Mantido só para não tentar apagar esse arquivo compartilhado. */
    private final String LEGACY_DEFAULT_PICTURE = "https://my-portfy.s3.amazonaws.com/People.svg";

    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final BCryptPasswordEncoder bCryptPasswordEncoder;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;
    private final ApplicationEventPublisher eventPublisher;

    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final RefreshTokenService refreshTokens;
    private final TokenVersionRegistry tokenVersions;

    public UserService(UserRepository userRepository, PostRepository postRepository, BCryptPasswordEncoder bCryptPasswordEncoder, ImageStorageService imageStorageService, ImageCleanupService imageCleanup, ApplicationEventPublisher eventPublisher, CurrentUserProvider currentUser, DistributedCache cache, RefreshTokenService refreshTokens, TokenVersionRegistry tokenVersions) {
        this.tokenVersions = tokenVersions;
        this.refreshTokens = refreshTokens;
        this.cache = cache;
        this.currentUser = currentUser;
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.bCryptPasswordEncoder = bCryptPasswordEncoder;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.eventPublisher = eventPublisher;
    }

    /** GET /users/me: 1 projecao (a autenticacao nao le mais o banco). */
    @Transactional(readOnly = true)
    public UserMeDto me() {
        Long id = currentUser.id();
        return userRepository.findMeById(id).orElseThrow(() ->
                new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
    }

    /**
     * GET /users/{id} em 1 projecao, sem serializar a entidade: com
     * open-in-view desligado, roles LAZY estourava
     * LazyInitializationException na serializacao (login pos-autenticacao).
     * Dono/admin recebe os dados da conta; os demais, so o DTO publico
     * (sem e-mail nem roles).
     */
    @Transactional(readOnly = true)
    public Object getByIdDto(Long id) {
        UserPrincipal principal = currentUser.principal();
        boolean ownOrAdmin = principal != null
                && (id.equals(principal.getId()) || principal.hasRole(ADMIN));
        if (ownOrAdmin) {
            return userRepository.findMeById(id).orElseThrow(() ->
                    new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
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
        return userRepository.findByIdForUpdate(id).orElseThrow(() ->
                new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE));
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
        // conforme o gênero (UserGetDto.gender).
        object.setProfilePictureURL(null);
        userRepository.saveAndFlush(object);
        log.info("New user created: {}", object.getUsername());
        // Efeito colateral via evento de domínio: o listener de e-mail
        // roda síncrono e marca se a confirmação saiu de verdade.
        UserRegisteredEvent event = new UserRegisteredEvent(object);
        eventPublisher.publishEvent(event);
        return event.isConfirmationEmailSent();
    }


    /**
     * Projeções públicas dos autores de uma página, em 1 query (sem N+1
     * de autor nas listagens). Substitui a antiga projeção singular
     * cacheada, que nunca era chamada.
     */
    @Transactional(readOnly = true)
    public java.util.List<com.myportfy.identity.api.UserSuggestionDto> suggestions(String q) {
        String term = q == null ? "" : q.trim().replace("%", "").replace("_", "");
        // Termo vazio (só "@") sugere as primeiras pessoas, limite 8.
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        return userRepository.findSuggestions(term, viewerId,
                java.time.Instant.now(),
                org.springframework.data.domain.PageRequest.of(0, 8));
    }

    @Transactional(readOnly = true)
    public java.util.Map<Long, UserGetDto> authorProjections(
            java.util.Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return java.util.Map.of();
        }
        return userRepository.findAuthorProjections(userIds).stream()
                .collect(java.util.stream.Collectors.toMap(
                        UserGetDto::getId, dto -> dto));
    }

    private void evictAuthor(User user) {
        cache.evictByPrefix("content:feed:public:");
        // O portfólio público exibe nome/foto do dono: sem invalidar,
        // a foto antiga ficaria até o TTL de 10 min expirar.
        if (user.getUsername() != null) {
            cache.evict("portfolio:public:" + user.getUsername().toLowerCase());
        }
    }

    @Transactional(propagation = REQUIRED)
    public void delete(Long id) {
        UserPrincipal userPrincipal = currentUser.principal();
        if(!userPrincipal.hasRole(ADMIN) && !id.equals(userPrincipal.getId())){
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

    private static Pageable cappedSearchPage(Pageable pageable) {
        int size = Math.min(Math.max(pageable.getPageSize(), 1), MAX_SEARCH_PAGE_SIZE);
        return PageRequest.of(Math.max(pageable.getPageNumber(), 0), size);
    }

    /**
     * Busca pública por prefixo do nome em projeção DTO (sem entidade,
     * e-mail ou roles), paginada com teto de 20. Curingas de LIKE são
     * removidos para o termo não virar listagem geral.
     */
    @Transactional(readOnly = true)
    public Page<UserGetDto> findDtoByName(String name, Pageable pageable) {
        String term = name == null ? "" : name.trim().replace("%", "").replace("_", "");
        if (term.isEmpty()) {
            throw new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        }
        Page<UserGetDto> page = userRepository.findPublicByFullNamePrefix(
                term, cappedSearchPage(pageable));
        if (page.getTotalElements() == 0) {
            throw new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        }
        return page;
    }

    @Transactional(readOnly = true)
    public User findByEmailIgnoreCase(String email) {
        log.info("Fetching users by email: {}", email);
        User user = userRepository.findByEmailIgnoreCase(email);
        if(user == null){
            log.error("User with email: {} not found", email);
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este e-mail");
        }
        return user;
    }

    /** Idem {@link #findDtoByName}, por prefixo do username. */
    @Transactional(readOnly = true)
    public Page<UserGetDto> findDtoByUsername(String username, Pageable pageable) {
        String term = username == null ? "" : username.trim().replace("%", "").replace("_", "");
        if (term.isEmpty()) {
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este nome de usuário");
        }
        Page<UserGetDto> page = userRepository.findPublicByUsernamePrefix(
                term, cappedSearchPage(pageable));
        if (page.getTotalElements() == 0) {
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este nome de usuário");
        }
        return page;
    }


    public void isCurrentUserLoggedIn(Long id) {
        if (currentUser.principal() == null){
            throw new AuthorizationException(AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
    }

    @Transactional(propagation = REQUIRED)
    public void updatePassword(PasswordDto passwordUpdate) {
        User user = findById(currentUser.id());
        user.setPassword(bCryptPasswordEncoder.encode(passwordUpdate.getPassword()));
        user.setTokenVersion(user.getTokenVersion() + 1);
        user.setUpdatedAt(now());
        log.info("Updating user password for user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        refreshTokens.revokeAllForUser(user.getId());
        // Access JWT ja emitido com a versao anterior deixa de valer.
        tokenVersions.bump(user.getId(), user.getTokenVersion());
    }

    @Transactional(propagation = REQUIRED)
    public User updateCurrentUserProfile(UserMeUpdateDto object) {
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
        user.setUpdatedAt(now());
        log.info("Updating own profile, id: {}", user.getId());
        User saved = userRepository.saveAndFlush(user);
        evictAuthor(saved);
        return saved;
    }

    @Transactional(propagation = REQUIRED)
    public void changeCurrentUserPassword(ChangePasswordDto object) {
        User user = findById(currentUser.id());
        if (!bCryptPasswordEncoder.matches(object.getCurrentPassword(), user.getPassword())) {
            log.error("Wrong current password on password change for user {}", user.getUsername());
            throw new InvalidCredentialsException(
                    "INVALID_CURRENT_PASSWORD", "A senha atual está incorreta.");
        }
        if (!PasswordValidator.validatePassword(object.getNewPassword())) {
            throw new InvalidPasswordException(
                    "A senha deve conter letras maiúsculas, minúsculas e números.");
        }
        if (!object.getConfirmPassword().equals(object.getNewPassword())) {
            throw new InvalidPasswordException("As senhas devem ser iguais.");
        }
        if (object.getNewPassword().equals(object.getCurrentPassword())) {
            throw new InvalidPasswordException(
                    "A nova senha deve ser diferente da senha atual.");
        }
        user.setPassword(bCryptPasswordEncoder.encode(object.getNewPassword()));
        user.setTokenVersion(user.getTokenVersion() + 1);
        user.setUpdatedAt(now());
        log.info("Password changed by user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        // Troca de senha derruba as sessoes (refresh) existentes.
        refreshTokens.revokeAllForUser(user.getId());
        // Access JWT ja emitido com a versao anterior deixa de valer.
        tokenVersions.bump(user.getId(), user.getTokenVersion());
    }

    public void enableUser(Long id) {
        log.info("Enable email for user with id: {}", id);
        userRepository.enableEmail(id);
    }

    @Transactional(propagation = REQUIRED)
    public void resetPassword(PasswordDto passwordUpdate, User user) {
        user.setPassword(bCryptPasswordEncoder.encode(passwordUpdate.getPassword()));
        user.setTokenVersion(user.getTokenVersion() + 1);
        if (!user.getIsEmailEnabled()) {
            enableUser(user.getId());
        }
        user.setUpdatedAt(now());
        log.info("Reset password for user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        refreshTokens.revokeAllForUser(user.getId());
        // Access JWT ja emitido com a versao anterior deixa de valer.
        tokenVersions.bump(user.getId(), user.getTokenVersion());
    }

    @Transactional(propagation = REQUIRED)
    public URI uploadProfilePicture(BufferedImage jpgImage, String fileName, User user) {
        URI uri = imageStorageService.uploadFile(
                ImageUtils.getInputStream(jpgImage, "JPG"),
                fileName,
                "image");
        String previous = user.getProfilePictureURL();
        user.setProfilePictureURL(uri.toString());
        log.info("Profile picture added to user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        // Anterior só sai do provedor depois da nova salva (afterCommit)
        // e se ninguém mais referenciar a mesma URL.
        if (!Objects.equals(previous, LEGACY_DEFAULT_PICTURE)) {
            imageCleanup.deleteIfUnreferenced(previous);
        }
        evictAuthor(user);
        return uri;
    }

    @Transactional
    public void deleteProfilePicture(User user) {
        String urlPicture = user.getProfilePictureURL();
        if(urlPicture == null) {
            log.error("User profile picture not found, user: {}", user.getUsername());
            throw new ObjectNotFoundException("Você não possui foto de perfil.");
        }
        // URL inteira: cada provedor extrai sua chave/public_id dela.
        // O avatar legado compartilhado não é apagado do storage.
        user.setProfilePictureURL(null);
        log.info("Removing the user's profile picture: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        if (!Objects.equals(urlPicture, LEGACY_DEFAULT_PICTURE)) {
            imageCleanup.deleteIfUnreferenced(urlPicture);
        }
        evictAuthor(user);
    }

    @Transactional(readOnly = true)
    public boolean isDisabledAccount(String email) {
        return email != null && userRepository.existsDisabledByEmailIgnoreCase(email.trim());
    }

    public void reactivateUser(String email) {
        log.info("Reactivate user by email: {}", email);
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
        if(user == null){
            log.error("Username not found: {}", identifier);
            throw new UsernameNotFoundException("Username não encontrado: " + identifier);
        }
        return new UserPrincipal(user.getId(), user.getUsername(), user.getPassword(), user.getRoles(), user.getTokenVersion());
    }
}
