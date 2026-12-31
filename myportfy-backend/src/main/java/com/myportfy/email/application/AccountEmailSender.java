package com.myportfy.email.application;

import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailAccountDeleted;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailChangeConfirmation;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailChangeRelease;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailConfirmAccount;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailReactivateAccount;
import static com.myportfy.email.infrastructure.AccountEmailHtml.buildEmailResetPassword;
import static java.time.LocalDateTime.now;

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.EmailException;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;

/**
 * E-mails de conta: confirmação, atualização de senha e
 * recuperação. Cada envio cria o token de confirmação do seu propósito
 * e entrega como e-mail de sistema essencial. A casca de entrega
 * (provedores, orçamento, métricas) é do EmailDelivery.
 */
@Slf4j
public class AccountEmailSender {

    private final ConfirmationTokenService tokenService;
    private final UserService userService;
    private final EmailDelivery delivery;
    private final String frontBaseUrl;
    private final String urlConfirmAccount;
    private final String urlResetPassword;
    private final String urlReactivate;
    private final String urlReactivatePage;
    private final String urlEmailChangeRelease;
    private final String urlEmailChangeConfirm;

    public AccountEmailSender(
            ConfirmationTokenService tokenService,
            UserService userService,
            EmailDelivery delivery,
            String frontBaseUrl,
            String urlConfirmAccount,
            String urlResetPassword,
            String urlReactivate,
            String urlReactivatePage,
            String urlEmailChangeRelease,
            String urlEmailChangeConfirm) {
        this.tokenService = tokenService;
        this.userService = userService;
        this.delivery = delivery;
        this.frontBaseUrl = frontBaseUrl;
        this.urlConfirmAccount = urlConfirmAccount;
        this.urlResetPassword = urlResetPassword;
        this.urlReactivate = urlReactivate;
        this.urlReactivatePage = urlReactivatePage;
        this.urlEmailChangeRelease = urlEmailChangeRelease;
        this.urlEmailChangeConfirm = urlEmailChangeConfirm;
    }

    /**
     * Quem despacha é o EmailService, de forma assíncrona (#1188):
     * este método roda na thread do pool, cria o token e entrega.
     * A resposta do cadastro não espera este envio: a honestidade
     * dela (emailConfirmationSent) vem da capacidade de entrega do
     * provedor, conferida sem rede por quem despacha. Falha aqui
     * dentro só aparece em log; o usuário tem o caminho de reenvio.
     * Sem lock global: cadastros concorrentes nao se serializam atras
     * da chamada de rede de um deles.
     */
    public void sendAccountConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(
                new ConfirmationToken(token, now().plusMinutes(20), user, TokenPurpose.ACCOUNT_CONFIRMATION));
        log.info("Sending confirmation email to user: {}", user.getUsername());
        sendSystemEmail(
                user.getEmail(),
                "Confirmação de conta",
                buildEmailConfirmAccount(frontBaseUrl, user.getUsername(), urlConfirmAccount + token));
    }

    public void sendResetPassword(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(10), user, TokenPurpose.PASSWORD_RESET));
        log.info("Sending password reset confirmation email to user: {}", user.getUsername());

        sendSystemEmail(
                user.getEmail(),
                "Recuperar conta",
                buildEmailResetPassword(frontBaseUrl, user.getUsername(), urlResetPassword + token));
    }

    /**
     * Reativacao (#763): o token carrega so o e-mail (a conta esta
     * desativada e nao se carrega pela restricao da entidade) e vale
     * 1 hora; a janela de 30 dias quem controla e o pedido.
     */
    public void sendReactivation(String email, String username) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusHours(1), email, TokenPurpose.ACCOUNT_REACTIVATION));
        log.info("Sending reactivation email to user: {}", username);
        deliverEssential(
                email,
                "Reativar sua conta",
                buildEmailReactivateAccount(frontBaseUrl, username, urlReactivate + token));
    }

    /**
     * Liberação da troca de e-mail (#1057, Modelo B): token de 1h
     * ao e-mail ATUAL — é a posse dele que autoriza a troca numa
     * conta já confirmada.
     */
    public void sendEmailChangeRelease(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusHours(1), user, TokenPurpose.EMAIL_CHANGE_RELEASE));
        log.info("Sending email change release to user: {}", user.getUsername());
        sendSystemEmail(
                user.getEmail(),
                "Libere a troca de e-mail",
                buildEmailChangeRelease(frontBaseUrl, user.getUsername(), urlEmailChangeRelease + token));
    }

    /**
     * Confirmação da troca de e-mail (#1057): token de 1h ao
     * e-mail NOVO (o pendente) — clicar nele é o que faz a troca
     * valer. O destinatário ainda não é o e-mail da conta, então
     * o envio não passa pela conferência de existência do
     * {@code sendSystemEmail}.
     */
    public void sendEmailChangeConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(
                new ConfirmationToken(token, now().plusHours(1), user, TokenPurpose.EMAIL_CHANGE_CONFIRMATION));
        log.info("Sending email change confirmation to user: {}", user.getUsername());
        deliverEssential(
                user.getPendingEmail(),
                "Confirme seu novo e-mail",
                buildEmailChangeConfirmation(frontBaseUrl, user.getUsername(), urlEmailChangeConfirm + token));
    }

    /** Aviso da exclusão (#763): explica a janela de 30 dias para voltar. */
    public void sendAccountDeleted(String email, String username) {
        log.info("Sending account deleted notice to user: {}", username);
        deliverEssential(
                email, "Sua conta foi excluída", buildEmailAccountDeleted(frontBaseUrl, username, urlReactivatePage));
    }

    private void sendSystemEmail(String emailTo, String subject, String content) {
        userService.findByEmailIgnoreCase(emailTo);
        deliverEssential(emailTo, subject, content);
    }

    private void deliverEssential(String emailTo, String subject, String content) {
        try {
            delivery.deliver(null, emailTo, subject, content, EmailBudget.Priority.ESSENTIAL);
        } catch (Exception e) {
            log.error("Failed to send system email with subject {}", subject, e);
            throw new EmailException("Houve um erro ao tentar enviar este email...");
        }
    }
}
