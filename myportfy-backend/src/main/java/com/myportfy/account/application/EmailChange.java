package com.myportfy.account.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.api.request.EmailChangeRequest;
import com.myportfy.account.api.response.EmailChangeResponse;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.EmailChangeConfirmationRequestedEvent;
import com.myportfy.account.domain.EmailChangeReleaseRequestedEvent;
import com.myportfy.account.domain.EmailChangeStep;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.platform.api.validation.EmailValidator;
import com.myportfy.shared.domain.ConfirmationTokenException;
import com.myportfy.shared.domain.InvalidCredentialsException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.shared.domain.ProfileUpdateException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Troca de e-mail pendente (#1057): nada muda até o fluxo
 * concluir — login, avisos e recuperação seguem no e-mail atual
 * e os vínculos sociais não são tocados (são com a conta, não
 * com o e-mail). Conta não confirmada confirma direto pelo link
 * do e-mail novo; conta confirmada segue o Modelo B: o link de
 * liberação vai ao e-mail atual e só depois dele o de
 * confirmação vai ao novo. O envio de cada etapa é efeito do
 * listener de e-mail, síncrono: falhou o envio, o passo desfaz.
 */
@Service
@Slf4j
public class EmailChange {

    /** Sentinela de "nenhum token a preservar" nas invalidações em massa. */
    private static final long NO_TOKEN = -1L;

    private final UserRepository userRepository;
    private final CurrentUserProvider currentUser;
    private final BCryptPasswordEncoder passwordEncoder;
    private final ConfirmationTokenService tokenService;
    private final ApplicationEventPublisher eventPublisher;

    public EmailChange(
            UserRepository userRepository,
            CurrentUserProvider currentUser,
            BCryptPasswordEncoder passwordEncoder,
            ConfirmationTokenService tokenService,
            ApplicationEventPublisher eventPublisher) {
        this.userRepository = userRepository;
        this.currentUser = currentUser;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.eventPublisher = eventPublisher;
    }

    /**
     * Abre (ou reinicia) a troca pendente: confere a senha atual,
     * o formato e a unicidade do e-mail novo e dispara o e-mail
     * da primeira etapa. É a exceção à regra da escrita com
     * e-mail confirmado — sem ela, a conta não confirmada com
     * e-mail errado não teria saída.
     */
    @Transactional
    public EmailChangeResponse request(EmailChangeRequest object) {
        User user = loadCurrentUser();
        if (!passwordEncoder.matches(object.getCurrentPassword(), user.getPassword())) {
            log.warn("Wrong current password on email change for user {}", user.getUsername());
            throw new InvalidCredentialsException("INVALID_CURRENT_PASSWORD", "A senha atual está incorreta.");
        }
        String newEmail = object.getNewEmail().trim();
        if (!EmailValidator.validateEmail(newEmail)) {
            throw new ProfileUpdateException(
                    HttpStatus.UNPROCESSABLE_ENTITY, "EMAIL_INVALID", "Informe um e-mail válido.");
        }
        if (newEmail.equalsIgnoreCase(user.getEmail())) {
            throw new ProfileUpdateException(
                    HttpStatus.UNPROCESSABLE_ENTITY, "EMAIL_SAME_AS_CURRENT", "O novo e-mail é igual ao atual.");
        }
        // O e-mail novo difere do próprio, então existir é ser de
        // outra conta (a mesma leitura da troca no perfil, #997).
        if (userRepository.existsByEmailIgnoreCase(newEmail)) {
            throw new ProfileUpdateException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "Este e-mail já está em uso.");
        }
        // Pedido novo reinicia o fluxo: os links já enviados morrem.
        invalidateChangeTokens(user.getId(), NO_TOKEN);
        user.setPendingEmail(newEmail);
        user.setUpdatedAt(now());
        userRepository.saveAndFlush(user);
        log.info("Email change requested by user {}", user.getUsername());
        if (Boolean.TRUE.equals(user.getIsEmailEnabled())) {
            eventPublisher.publishEvent(new EmailChangeReleaseRequestedEvent(user));
            return new EmailChangeResponse(
                    newEmail, EmailChangeStep.AWAITING_RELEASE, EmailChangeResponse.mask(user.getEmail()));
        }
        eventPublisher.publishEvent(new EmailChangeConfirmationRequestedEvent(user));
        return new EmailChangeResponse(
                newEmail, EmailChangeStep.AWAITING_CONFIRMATION, EmailChangeResponse.mask(newEmail));
    }

    /** Cancela a troca pendente; sem pendente, é no-op (204 igual). */
    @Transactional
    public void cancel() {
        User user = loadCurrentUser();
        if (user.getPendingEmail() == null) {
            return;
        }
        user.setPendingEmail(null);
        user.setUpdatedAt(now());
        userRepository.saveAndFlush(user);
        invalidateChangeTokens(user.getId(), NO_TOKEN);
        log.info("Email change cancelled by user {}", user.getUsername());
    }

    /**
     * Liberação do Modelo B (link no e-mail atual): consome o
     * token de liberação e dispara a confirmação ao e-mail novo.
     * Sem troca pendente (cancelada depois do envio), o link não
     * vale mais.
     */
    @Transactional
    public void release(String token) {
        ConfirmationToken cToken = tokenService.requireValid(token, TokenPurpose.EMAIL_CHANGE_RELEASE);
        User user = cToken.getUser();
        if (user.getPendingEmail() == null) {
            throw new ConfirmationTokenException("Este token expirou ou já foi utilizado.");
        }
        tokenService.consume(cToken);
        tokenService.invalidatePendingByPurpose(user.getId(), TokenPurpose.EMAIL_CHANGE_RELEASE, cToken.getId());
        eventPublisher.publishEvent(new EmailChangeConfirmationRequestedEvent(user));
        log.info("Email change released for user {}", user.getUsername());
    }

    /**
     * Confirmação final (link no e-mail novo, os dois modelos):
     * é este clique que faz a troca valer — e-mail novo entra,
     * pendente limpa e a conta fica confirmada. Devolve o usuário
     * para o controller renovar a sessão de quem clicou logado.
     */
    @Transactional
    public User confirm(String token) {
        ConfirmationToken cToken = tokenService.requireValid(token, TokenPurpose.EMAIL_CHANGE_CONFIRMATION);
        User user = cToken.getUser();
        String pending = user.getPendingEmail();
        if (pending == null) {
            throw new ConfirmationTokenException("Este token expirou ou já foi utilizado.");
        }
        // Entre o pedido e o clique outra conta pode ter ficado
        // com o endereço: a unicidade é conferida de novo aqui,
        // antes de consumir o token.
        if (userRepository.existsByEmailIgnoreCase(pending)) {
            throw new ProfileUpdateException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "Este e-mail já está em uso.");
        }
        tokenService.consume(cToken);
        user.setEmail(pending);
        user.setPendingEmail(null);
        user.setIsEmailEnabled(true);
        user.setUpdatedAt(now());
        userRepository.saveAndFlush(user);
        invalidateChangeTokens(user.getId(), cToken.getId());
        // O link de confirmação de conta do e-mail antigo não
        // serve mais: a conta já está confirmada no novo.
        tokenService.invalidatePendingByPurpose(user.getId(), TokenPurpose.ACCOUNT_CONFIRMATION, NO_TOKEN);
        log.info("Email change confirmed for user {}", user.getUsername());
        return user;
    }

    private void invalidateChangeTokens(Long userId, long exceptTokenId) {
        tokenService.invalidatePendingByPurpose(userId, TokenPurpose.EMAIL_CHANGE_RELEASE, exceptTokenId);
        tokenService.invalidatePendingByPurpose(userId, TokenPurpose.EMAIL_CHANGE_CONFIRMATION, exceptTokenId);
    }

    private User loadCurrentUser() {
        return userRepository
                .findById(currentUser.id())
                .orElseThrow(() -> new ObjectNotFoundException("Não encontrei nenhum usuário.."));
    }
}
