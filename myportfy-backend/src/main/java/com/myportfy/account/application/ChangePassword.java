package com.myportfy.account.application;

import static java.time.LocalDateTime.now;
import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.api.request.ChangePasswordRequest;
import com.myportfy.account.api.request.PasswordRequest;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.shared.domain.InvalidCredentialsException;
import com.myportfy.shared.domain.InvalidPasswordException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Troca, atualização e redefinição de senha; toda troca derruba sessões. */
@Service
@Slf4j
public class ChangePassword {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final CurrentUserProvider currentUser;
    private final RefreshTokenService refreshTokens;
    private final TokenVersionRegistry tokenVersions;

    public ChangePassword(
            UserRepository userRepository,
            BCryptPasswordEncoder passwordEncoder,
            CurrentUserProvider currentUser,
            RefreshTokenService refreshTokens,
            TokenVersionRegistry tokenVersions) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.currentUser = currentUser;
        this.refreshTokens = refreshTokens;
        this.tokenVersions = tokenVersions;
    }

    @Transactional(propagation = REQUIRED)
    public void updateCurrent(PasswordRequest passwordUpdate) {
        User user = findCurrentUser();
        applyNewPassword(user, passwordUpdate.getPassword());
        log.info("Updating user password for user: {}", user.getUsername());
        saveAndRevokeSessions(user);
    }

    @Transactional(propagation = REQUIRED)
    public void changeCurrent(ChangePasswordRequest object) {
        User user = findCurrentUser();
        if (!passwordEncoder.matches(object.getCurrentPassword(), user.getPassword())) {
            log.error("Wrong current password on password change for user {}", user.getUsername());
            throw new InvalidCredentialsException("INVALID_CURRENT_PASSWORD", "A senha atual está incorreta.");
        }
        if (!PasswordValidator.validatePassword(object.getNewPassword())) {
            throw new InvalidPasswordException(
                    "A senha deve conter letras maiúsculas, minúsculas, números e caracteres especiais.");
        }
        if (!object.getConfirmPassword().equals(object.getNewPassword())) {
            throw new InvalidPasswordException("As senhas devem ser iguais.");
        }
        if (object.getNewPassword().equals(object.getCurrentPassword())) {
            throw new InvalidPasswordException("A nova senha deve ser diferente da senha atual.");
        }
        applyNewPassword(user, object.getNewPassword());
        log.info("Password changed by user: {}", user.getUsername());
        saveAndRevokeSessions(user);
    }

    @Transactional(propagation = REQUIRED)
    public void reset(PasswordRequest passwordUpdate, User user) {
        applyNewPassword(user, passwordUpdate.getPassword());
        if (!user.getIsEmailEnabled()) {
            userRepository.enableEmail(user.getId());
        }
        log.info("Reset password for user: {}", user.getUsername());
        saveAndRevokeSessions(user);
    }

    private User findCurrentUser() {
        return userRepository
                .findById(currentUser.id())
                .orElseThrow(() -> new ObjectNotFoundException("Não encontrei nenhum usuário.."));
    }

    private void applyNewPassword(User user, String rawPassword) {
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setTokenVersion(user.getTokenVersion() + 1);
        user.setUpdatedAt(now());
    }

    private void saveAndRevokeSessions(User user) {
        userRepository.saveAndFlush(user);
        refreshTokens.revokeAllForUser(user.getId());
        tokenVersions.bump(user.getId(), user.getTokenVersion());
    }
}
