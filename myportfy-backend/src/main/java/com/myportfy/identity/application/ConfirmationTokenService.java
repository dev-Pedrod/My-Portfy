package com.myportfy.identity.application;

import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.api.PasswordDto;
import com.myportfy.shared.api.DtoDomain;
import com.myportfy.identity.infrastructure.ConfirmationTokenRepository;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.domain.ConfirmationTokenException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;
import java.util.Optional;

import static java.time.LocalDateTime.now;

@Service
@Slf4j
public class ConfirmationTokenService {
    private final String TOKEN_NOT_FOUND_MESSAGE = "Este token não existe...";
    private final String TOKEN_EXCEPTION_MESSAGE = "Este token expirou ou já foi utilizado.";

    private final ConfirmationTokenRepository confirmationTokenRepository;
    private final UserService userService;
    private final CurrentUserProvider currentUser;

    public ConfirmationTokenService(ConfirmationTokenRepository confirmationTokenRepository, UserService userService,
                                    CurrentUserProvider currentUser) {
        this.confirmationTokenRepository = confirmationTokenRepository;
        this.userService = userService;
        this.currentUser = currentUser;
    }




    @Transactional
    public boolean create(ConfirmationToken object) {
        object.setCreatedAt(now());
        confirmationTokenRepository.saveAndFlush(object);
        log.info("New confirmation token created for user: {}", object.getUser().getUsername());
        return true;
    }


    @Transactional
    public ConfirmationToken update(ConfirmationToken object) {
        object.setUpdatedAt(now());
        log.info("Updated confirmation token id: {}", object.getId());
        return confirmationTokenRepository.saveAndFlush(object);
    }



    @Transactional(readOnly = true)
    public ConfirmationToken findByToken(String token) {
        Optional<ConfirmationToken> confirmationToken = confirmationTokenRepository.findByToken(token);
        return confirmationToken.orElseThrow(() -> {
            log.error("Confirmation token not found");
            return new ObjectNotFoundException(TOKEN_NOT_FOUND_MESSAGE);
        });
    }

    @Transactional
    public void validateAndConfirmAccount(String token) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.ACCOUNT_CONFIRMATION)) {
            cToken.setConfirmedAt(now());
            update(cToken);
            userService.enableUser(cToken.getUser().getId());
            log.info("Confirmed token and enabled user: {}", cToken.getUser().getUsername());
        }
    }

    @Transactional
    public void validateAndConfirmUpdatePassword(String token, PasswordDto password) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.PASSWORD_UPDATE)) {
            // Titularidade: o token precisa ser do usuário autenticado.
            // Divergência recebe o mesmo erro genérico de token inválido,
            // sem consumir o token nem revelar de quem ele é.
            if (cToken.getUser() == null
                    || !Objects.equals(cToken.getUser().getId(), currentUser.id())) {
                log.error("Confirmation token id: {} does not belong to the authenticated user",
                        cToken.getId());
                throw new ConfirmationTokenException(TOKEN_EXCEPTION_MESSAGE);
            }
            // Captura antes de invalidar: a invalidação limpa o contexto
            // de persistência e o proxy do usuário fica destacado.
            String username = cToken.getUser().getUsername();
            cToken.setConfirmedAt(now());
            update(cToken);
            invalidatePending(cToken);
            userService.updatePassword(password);
            log.info("Confirmed token and confirmed update password for user: {}", username);
        }
    }

    @Transactional
    public void validateAndConfirmResetPassword(String token, PasswordDto password) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.PASSWORD_RESET)) {
            String email = cToken.getUser().getEmail();
            String username = cToken.getUser().getUsername();
            cToken.setConfirmedAt(now());
            update(cToken);
            invalidatePending(cToken);
            userService.resetPassword(password, userService.findByEmailIgnoreCase(email));
            log.info("Confirmed token and confirmed password reset for user: {}", username);
        }
    }

    @Transactional
    public void validateAndReactivateUser(String token) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.ACCOUNT_REACTIVATION)) {
            cToken.setConfirmedAt(now());
            update(cToken);
            userService.reactivateUser(cToken.getUserEmail());
            log.info("Confirmed token and reactivated user by email: {}", cToken.getUserEmail());
        }
    }

    public boolean isValidToken(ConfirmationToken token, TokenPurpose purpose) {
        if (token.getPurpose() != purpose
                || token.getExpiresAt().isBefore(now())
                || token.getConfirmedAt() != null) {
            log.error("Invalid confirmation token id: {}", token.getId());
            throw new ConfirmationTokenException(TOKEN_EXCEPTION_MESSAGE);
        }
        return true;
    }

    private void invalidatePending(ConfirmationToken used) {
        if (used.getUser() != null) {
            confirmationTokenRepository.invalidatePendingForUser(
                    used.getUser().getId(), used.getId(), now());
        }
    }
}
