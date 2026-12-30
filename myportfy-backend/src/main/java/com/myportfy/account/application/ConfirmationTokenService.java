package com.myportfy.account.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.api.request.PasswordRequest;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.ConfirmationTokenRepository;
import com.myportfy.shared.domain.ConfirmationTokenException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class ConfirmationTokenService {
    private final String TOKEN_NOT_FOUND_MESSAGE = "Este token não existe...";
    private final String TOKEN_EXCEPTION_MESSAGE = "Este token expirou ou já foi utilizado.";

    private final ConfirmationTokenRepository confirmationTokenRepository;
    private final UserService userService;
    private final ChangePassword changePassword;

    public ConfirmationTokenService(
            ConfirmationTokenRepository confirmationTokenRepository,
            UserService userService,
            ChangePassword changePassword) {
        this.confirmationTokenRepository = confirmationTokenRepository;
        this.userService = userService;
        this.changePassword = changePassword;
    }

    @Transactional
    public boolean create(ConfirmationToken object) {
        object.setCreatedAt(now());
        confirmationTokenRepository.saveAndFlush(object);
        log.info(
                "New confirmation token created for user: {}",
                object.getUser() != null ? object.getUser().getUsername() : object.getUserEmail());
        return true;
    }

    @Transactional
    public ConfirmationToken update(ConfirmationToken object) {
        object.setUpdatedAt(now());
        log.info("Updated confirmation token id: {}", object.getId());
        return confirmationTokenRepository.saveAndFlush(object);
    }

    /**
     * Busca pelo token apresentado (o do link): o banco só guarda o
     * hash SHA-256, então a busca compara hashes (#1119).
     */
    @Transactional(readOnly = true)
    public ConfirmationToken findByToken(String token) {
        Optional<ConfirmationToken> confirmationToken =
                confirmationTokenRepository.findByTokenHash(ConfirmationToken.hashOf(token));
        return confirmationToken.orElseThrow(() -> {
            log.error("Confirmation token not found");
            return new ObjectNotFoundException(TOKEN_NOT_FOUND_MESSAGE);
        });
    }

    @Transactional
    public User validateAndConfirmAccount(String token) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.ACCOUNT_CONFIRMATION)) {
            cToken.setConfirmedAt(now());
            update(cToken);
            userService.enableUser(cToken.getUser().getId());
            log.info("Confirmed token and enabled user: {}", cToken.getUser().getUsername());
        }
        return cToken.getUser();
    }

    /**
     * Retorno da exclusao (#763): o token de reativacao carrega o
     * e-mail (a conta desativada nao se carrega pela restricao da
     * entidade); validar limpa o disabledAt. Uso unico: confirmar o
     * token e invalidar os pendentes do mesmo proposito.
     */
    @Transactional
    public void validateAndReactivateUser(String token) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.ACCOUNT_REACTIVATION)) {
            cToken.setConfirmedAt(now());
            update(cToken);
            confirmationTokenRepository.invalidatePendingReactivationForEmail(
                    cToken.getUserEmail(), cToken.getId(), now());
            userService.reactivateUser(cToken.getUserEmail());
            log.info("Confirmed token and reactivated user");
        }
    }

    @Transactional
    public void validateAndConfirmResetPassword(String token, PasswordRequest password) {
        ConfirmationToken cToken = findByToken(token);
        if (isValidToken(cToken, TokenPurpose.PASSWORD_RESET)) {
            String email = cToken.getUser().getEmail();
            String username = cToken.getUser().getUsername();
            cToken.setConfirmedAt(now());
            update(cToken);
            invalidatePending(cToken);
            changePassword.reset(password, userService.findByEmailIgnoreCase(email));
            log.info("Confirmed token and confirmed password reset for user: {}", username);
        }
    }

    /**
     * Token válido da finalidade, SEM consumir (#1057): quem
     * orquestra fluxos de mais de um passo (a troca de e-mail)
     * valida aqui e consome com {@link #consume} só quando o
     * efeito do passo foi aplicado.
     */
    @Transactional(readOnly = true)
    public ConfirmationToken requireValid(String token, TokenPurpose purpose) {
        ConfirmationToken cToken = findByToken(token);
        isValidToken(cToken, purpose);
        return cToken;
    }

    /** Consome o token (uso único): marca o uso e persiste. */
    @Transactional
    public void consume(ConfirmationToken token) {
        token.setConfirmedAt(now());
        update(token);
    }

    /** Invalida os demais pendentes da finalidade do usuário (#1057). */
    @Transactional
    public void invalidatePendingByPurpose(Long userId, TokenPurpose purpose, Long exceptId) {
        confirmationTokenRepository.invalidatePendingByPurpose(userId, purpose, exceptId, now());
    }

    /** Há token pendente e vigente da finalidade para o usuário? (#1057) */
    @Transactional(readOnly = true)
    public boolean hasPendingToken(Long userId, TokenPurpose purpose) {
        return confirmationTokenRepository.existsByUserIdAndPurposeAndConfirmedAtIsNullAndExpiresAtAfter(
                userId, purpose, now());
    }

    @Transactional
    public boolean isValidToken(ConfirmationToken token, TokenPurpose purpose) {
        if (token.getPurpose() != purpose || token.getExpiresAt().isBefore(now()) || token.getConfirmedAt() != null) {
            log.error("Invalid confirmation token id: {}", token.getId());
            throw new ConfirmationTokenException(TOKEN_EXCEPTION_MESSAGE);
        }
        return true;
    }

    private void invalidatePending(ConfirmationToken used) {
        if (used.getUser() != null) {
            confirmationTokenRepository.invalidatePendingForUser(used.getUser().getId(), used.getId(), now());
        }
    }
}
