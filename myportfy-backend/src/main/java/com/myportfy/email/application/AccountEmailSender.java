package com.myportfy.email.application;

import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailConfirmAccount;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailResetPassword;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailUpdatePassword;
import static com.myportfy.email.infrastructure.ReactivateEmailHtml.buildEmailReactivateUser;
import static java.time.LocalDateTime.now;

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.email.domain.Email;
import com.myportfy.shared.domain.EmailException;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;

/**
 * E-mails de conta: confirmação, atualização de senha, recuperação e
 * reativação. Cada envio cria o token de confirmação do seu propósito
 * e entrega como e-mail de sistema essencial. A casca de entrega
 * (provedores, orçamento, métricas) é do EmailDelivery.
 */
@Slf4j
public class AccountEmailSender {

    private final ConfirmationTokenService tokenService;
    private final UserService userService;
    private final EmailDelivery delivery;
    private final String urlConfirmAccount;
    private final String urlReactivateAccount;
    private final String urlResetPassword;

    public AccountEmailSender(
            ConfirmationTokenService tokenService,
            UserService userService,
            EmailDelivery delivery,
            String urlConfirmAccount,
            String urlReactivateAccount,
            String urlResetPassword) {
        this.tokenService = tokenService;
        this.userService = userService;
        this.delivery = delivery;
        this.urlConfirmAccount = urlConfirmAccount;
        this.urlReactivateAccount = urlReactivateAccount;
        this.urlResetPassword = urlResetPassword;
    }

    /**
     * Síncrono de propósito (sem @Async): quem chama no cadastro precisa
     * saber se o envio falhou para responder com honestidade
     * (emailConfirmationSent). O custo é o cadastro esperar o provedor.
     * Sem lock global: cadastros concorrentes nao se serializam atras
     * da chamada de rede de um deles (timeouts curtos nos provedores
     * limitam a espera).
     */
    public void sendAccountConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(
                new ConfirmationToken(token, now().plusMinutes(20), user, TokenPurpose.ACCOUNT_CONFIRMATION));
        log.info("Sending confirmation email to: {}", user.getEmail());
        sendSystemEmail(new Email(
                user.getEmail(),
                "Confirmação de conta",
                buildEmailConfirmAccount(user.getUsername(), urlConfirmAccount + token)));
    }

    public void sendPasswordUpdateConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        log.info("Sending password update confirmation email to: {}", user.getEmail());
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(15), user, TokenPurpose.PASSWORD_UPDATE));

        sendSystemEmail(new Email(
                user.getEmail(),
                "Confirme sua atualização de senha",
                buildEmailUpdatePassword(user.getUsername(), token)));
    }

    public void sendResetPassword(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(10), user, TokenPurpose.PASSWORD_RESET));
        log.info("Sending password reset confirmation email to: {}", user.getEmail());

        sendSystemEmail(new Email(
                user.getEmail(),
                "Recuperar conta",
                buildEmailResetPassword(user.getUsername(), urlResetPassword + token)));
    }

    public void sendEmailReactivateUser(String email) {
        String token = UUID.randomUUID().toString();
        tokenService.create(
                new ConfirmationToken(token, now().plusMinutes(30), email, TokenPurpose.ACCOUNT_REACTIVATION));
        log.info("Sending account reactivation email to: {}", email);
        sendSystemEmailUserDisabled(
                new Email(email, "Reative sua conta", buildEmailReactivateUser(urlReactivateAccount + token)));
    }

    private void sendSystemEmail(Email email) {
        userService.findByEmailIgnoreCase(email.getEmailTo());
        try {
            delivery.deliver(
                    null, email.getEmailTo(), email.getSubject(), email.getContent(), EmailBudget.Priority.ESSENTIAL);
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException("Houve um erro ao tentar enviar este email...");
        }
    }

    private void sendSystemEmailUserDisabled(Email email) {
        try {
            delivery.deliver(
                    null, email.getEmailTo(), email.getSubject(), email.getContent(), EmailBudget.Priority.ESSENTIAL);
            log.info("Sending email to deactivated user: {}", email.getEmailTo());
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException("Falha ao enviar email");
        }
    }
}
