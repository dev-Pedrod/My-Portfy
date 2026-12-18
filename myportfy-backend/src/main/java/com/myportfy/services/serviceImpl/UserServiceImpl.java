package com.myportfy.services.serviceImpl;

import com.myportfy.domain.User;
import com.myportfy.domain.enums.Role;
import com.myportfy.dto.PasswordDto;
import com.myportfy.dto.UserPrincipal;
import com.myportfy.dto.user.ChangePasswordDto;
import com.myportfy.dto.user.UserGetDto;
import com.myportfy.dto.user.UserMeUpdateDto;
import com.myportfy.repositories.PostRepository;
import com.myportfy.repositories.UserRepository;
import com.myportfy.services.IEmailService;
import com.myportfy.services.IImageStorageService;
import com.myportfy.services.IUserService;
import com.myportfy.services.exceptions.AuthorizationException;
import com.myportfy.services.exceptions.InvalidCredentialsException;
import com.myportfy.services.exceptions.InvalidPasswordException;
import com.myportfy.services.exceptions.ObjectNotFoundException;
import com.myportfy.utils.FillNullProperty;
import com.myportfy.utils.validators.password.PasswordValidator;
import com.myportfy.utils.image.ImageUtils;
import lombok.extern.slf4j.Slf4j;
import org.modelmapper.ModelMapper;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.context.SecurityContextHolder;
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

import static com.myportfy.domain.enums.Role.ADMIN;
import static java.time.LocalDateTime.now;
import static org.springframework.transaction.annotation.Propagation.REQUIRED;

@Service
@Slf4j
public class UserServiceImpl implements IUserService {

    private final String USER_NOT_FOUND_MESSAGE = "Não encontrei nenhum usuário.. 😫";
    private final String AUTHORIZARTION_EXCEPTION_MESSAGE = "Acesso não autorizado.";
    /** Avatar fixo gravado em cadastros antigos; não é mais aplicado
     *  a novos usuários (foto fica null e o front escolhe pelo gênero).
     *  Mantido só para não tentar apagar esse arquivo compartilhado. */
    private final String LEGACY_DEFAULT_PICTURE = "https://my-portfy.s3.amazonaws.com/People.svg";

    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final BCryptPasswordEncoder bCryptPasswordEncoder;
    private final IImageStorageService imageStorageService;
    private final IEmailService emailService;
    private final ModelMapper modelMapper;

    public UserServiceImpl(UserRepository userRepository, PostRepository postRepository, BCryptPasswordEncoder bCryptPasswordEncoder, IImageStorageService imageStorageService, @Lazy IEmailService emailService, ModelMapper modelMapper) {
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.bCryptPasswordEncoder = bCryptPasswordEncoder;
        this.imageStorageService = imageStorageService;
        this.emailService = emailService;
        this.modelMapper = modelMapper;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserGetDto> findAll(Pageable pageable) {
        log.info("Fetching all users");
        return userRepository.findAll(pageable).map(x -> modelMapper.map(x, UserGetDto.class));
    }

    @Override
    public Page<?> findAllGeneric(Pageable pageable) {
        return null;
    }

    @Override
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
     * verdade (ver IUserService.create).
     */
    @Override
    public boolean create(User object) {
        object.setId(null);
        object.setPassword(bCryptPasswordEncoder.encode(object.getPassword()));
        object.setCreatedAt(now());
        // Sem foto padrão fixa: fica null e o front mostra o avatar
        // conforme o gênero (UserGetDto.gender).
        object.setProfilePictureURL(null);
        userRepository.saveAndFlush(object);
        log.info("New user created: {}", object.getUsername());
        try {
            emailService.sendAccountConfirmation(object);
            boolean canDeliver = emailService.canDeliverToAnyRecipient();
            if (!canDeliver) {
                log.warn("Confirmation email for {} may not be delivered: "
                        + "provider cannot deliver to any recipient "
                        + "(test sender or not configured)", object.getUsername());
            }
            return canDeliver;
        } catch (Exception e) {
            log.error("Failed to send confirmation email to {} (user already saved)",
                    object.getEmail(), e);
            return false;
        }
    }

    @Override
    public void create(User object, Object arg) {}

    @Override
    @Transactional(propagation = REQUIRED)
    public User update(User object) {
        UserPrincipal user = currentUserLoggedIn();
        if (!user.hasRole(ADMIN) && !object.getId().equals(user.getId())) {
            log.error("Authorization exception for user {} on update user {}", user.getUsername(), object.getUsername());
            throw new AuthorizationException(AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        log.info("Updating user, id: {}", object.getId());
        User updateObject = findById(object.getId());
        updateObject.setId(user.getId());
        Set<Role> role = updateObject.getRoles();
        LocalDateTime createAt = updateObject.getCreatedAt();

        if(object.getEmail() != null){
            object.setIsEmailEnabled(object.getEmail().equalsIgnoreCase(updateObject.getEmail()));
        } else {
            object.setIsEmailEnabled(updateObject.getIsEmailEnabled());
        }

        FillNullProperty.copyNonNullProperties(object, updateObject);

        updateObject.setCreatedAt(createAt);
        updateObject.setUpdatedAt(now());
        updateObject.setRoles(role);
        log.info("User updated, id: {}", object.getId());
        return userRepository.save(updateObject);
    }

    @Override
    public User update(User object, Object arg) {
        return null;
    }

    @Override
    @Transactional(propagation = REQUIRED)
    public void delete(Long id) {
        UserPrincipal userPrincipal = currentUserLoggedIn();
        if(!userPrincipal.hasRole(ADMIN) && !id.equals(userPrincipal.getId())){
            log.error("Authorization exception for user {} on delete user by id {}", userPrincipal.getUsername(), id);
            throw new AuthorizationException(AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        User user = findById(id);
        postRepository.deleteAll(user.getPosts());
        user.getPosts().clear();
        user.setDisabledAt(now());
        log.info("Deactivating user, id: {}", id);
        userRepository.saveAndFlush(user);
    }

    @Override
    @Transactional(readOnly = true)
    public List<User> findByName(String name) {
        log.info("Fetching users by name: {}", name);
        List<User> users = userRepository.findByFullNameStartsWithIgnoreCase(name);
        if(users.isEmpty()){
            log.error("User with name: {} not found", name);
            throw new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        }
        return users;
    }

    @Override
    @Transactional(readOnly = true)
    public User findByEmailIgnoreCase(String email) {
        log.info("Fetching users by email: {}", email);
        User user = userRepository.findByEmailIgnoreCase(email);
        if(user == null){
            log.error("User with email: {} not found", email);
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este e-mail 😥");
        }
        return user;
    }

    @Override
    @Transactional(readOnly = true)
    public List<User> findByUsername(String username) {
        log.info("Fetching users by username: {}", username);
        List<User> users = userRepository.findByUsernameStartsWithIgnoreCase(username);
        if(users.isEmpty()){
            log.error("User with username: {} not found", username);
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este nome de usuário 😥");
        }
        return users;
    }

    @Override
    public UserPrincipal currentUserLoggedIn() {
        try { return (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal(); }
        catch (Exception e) {
            log.error("Exception on get current user logged in", e);
            return null;
        }
    }

    @Override
    public void isCurrentUserLoggedIn(Long id) {
        if (this.currentUserLoggedIn() == null){
            throw new AuthorizationException(AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
    }

    @Override
    @Transactional(propagation = REQUIRED)
    public void updatePassword(PasswordDto passwordUpdate) {
        User user = findById(currentUserLoggedIn().getId());
        user.setPassword(bCryptPasswordEncoder.encode(passwordUpdate.getPassword()));
        user.setUpdatedAt(now());
        log.info("Updating user password for user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
    }

    @Override
    @Transactional(propagation = REQUIRED)
    public User updateCurrentUserProfile(UserMeUpdateDto object) {
        User user = findById(currentUserLoggedIn().getId());
        user.setFullName(object.getFullName().trim());
        if (object.getBirthDate() != null) {
            user.setBirthDate(object.getBirthDate());
        }
        if (object.getGender() != null) {
            user.setGender(object.getGender());
        }
        user.setUpdatedAt(now());
        log.info("Updating own profile, id: {}", user.getId());
        return userRepository.saveAndFlush(user);
    }

    @Override
    @Transactional(propagation = REQUIRED)
    public void changeCurrentUserPassword(ChangePasswordDto object) {
        User user = findById(currentUserLoggedIn().getId());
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
        user.setUpdatedAt(now());
        log.info("Password changed by user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
    }

    @Override
    public void enableUser(Long id) {
        log.info("Enable email for user with id: {}", id);
        userRepository.enableEmail(id);
    }

    @Override
    @Transactional(propagation = REQUIRED)
    public void resetPassword(PasswordDto passwordUpdate, User user) {
        user.setPassword(bCryptPasswordEncoder.encode(passwordUpdate.getPassword()));
        if (!user.getIsEmailEnabled()) {
            enableUser(user.getId());
        }
        user.setUpdatedAt(now());
        log.info("Reset password for user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
    }

    @Override
    @Transactional(propagation = REQUIRED)
    public URI uploadProfilePicture(BufferedImage jpgImage, String fileName, User user) {
        URI uri = imageStorageService.uploadFile(
                ImageUtils.getInputStream(jpgImage, "JPG"),
                fileName,
                "image");
        if (user.getProfilePictureURL() != null && !Objects.equals(user.getProfilePictureURL(), LEGACY_DEFAULT_PICTURE)) {
            deleteProfilePicture(user);
        }
        user.setProfilePictureURL(uri.toString());
        log.info("Profile picture added to user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        return uri;
    }

    @Override
    @Transactional
    public void deleteProfilePicture(User user) {
        String urlPicture = user.getProfilePictureURL();
        if(urlPicture == null) {
            log.error("User profile picture not found, user: {}", user.getUsername());
            throw new ObjectNotFoundException("Você não possui foto de perfil.");
        }
        // URL inteira: cada provedor extrai sua chave/public_id dela.
        // O avatar legado compartilhado não é apagado do storage.
        if (!Objects.equals(urlPicture, LEGACY_DEFAULT_PICTURE)) {
            imageStorageService.deletePicture(urlPicture);
        }
        user.setProfilePictureURL(null);
        log.info("Removing the user's profile picture: {}", user.getUsername());
        userRepository.saveAndFlush(user);
    }

    @Override
    public void reactivateUser(String email) {
        log.info("Reactivate user by email: {}", email);
        userRepository.reactivateUser(email);
    }

    // UserDetailsService
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        // O identificador do login pode ser o nome de usuário ou o e-mail.
        String identifier = username == null ? "" : username.trim();
        User user = userRepository.findByUsernameIgnoreCase(identifier);
        if (user == null) {
            user = userRepository.findByEmailIgnoreCase(identifier);
        }
        if(user == null){
            log.error("Username not found: {}", identifier);
            throw new UsernameNotFoundException("Username não encontrado: " + identifier);
        }
        return new UserPrincipal(user.getId(), user.getUsername(), user.getPassword(), user.getRoles());
    }
}
