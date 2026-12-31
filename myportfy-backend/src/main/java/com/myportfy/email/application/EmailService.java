package com.myportfy.email.application;

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.email.infrastructure.BrevoProperties;
import com.myportfy.email.infrastructure.EmailProperties;
import com.myportfy.email.infrastructure.EmailProvider;
import com.myportfy.platform.infrastructure.config.AppProperties;
import com.myportfy.shared.domain.EmailException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.tracing.Tracer;
import java.util.Comparator;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class EmailService {

    private final String EMAIL_EXCEPTION_MESSAGE = "Houve um erro ao tentar enviar este email...";

    private final UserService userService;

    /**
     * Provedores de entrega registrados como beans, ordenados por
     * prioridade (hoje Brevo, Resend, SMTP). Adicionar um provedor
     * novo não toca nesta classe: basta o novo @Component implementar
     * EmailProvider. Ver docs/architecture.md.
     */
    private final List<EmailProvider> providers;

    private final MeterRegistry meters;
    private final EmailBudget budget;
    private final Tracer tracer;
    private final String urlConfirmAccount;
    private final String urlResetPassword;
    private final String frontBaseUrl;
    private final Long notificationTemplateId;
    private final EmailDelivery delivery;
    private final NotificationDigestSender digestSender;
    private final AccountEmailSender accountSender;

    public EmailService(
            UserService userService,
            ConfirmationTokenService tokenService,
            List<EmailProvider> providers,
            AppProperties appProperties,
            MeterRegistry meters,
            Tracer tracer) {
        this(
                userService,
                tokenService,
                providers,
                appProperties,
                meters,
                new EmailBudget(new EmailProperties("onboarding@resend.dev", 300, 100, 3000)),
                tracer,
                new BrevoProperties("", null, 0L));
    }

    @org.springframework.beans.factory.annotation.Autowired
    public EmailService(
            UserService userService,
            ConfirmationTokenService tokenService,
            List<EmailProvider> providers,
            AppProperties appProperties,
            MeterRegistry meters,
            EmailBudget budget,
            Tracer tracer,
            BrevoProperties brevoProperties) {
        this.budget = budget;
        this.meters = meters;
        this.tracer = tracer;
        this.userService = userService;
        this.providers = providers.stream()
                .sorted(Comparator.comparingInt(EmailProvider::priority))
                .toList();
        // Links de e-mail sempre pelo dominio publico do front
        // (/api/... proxeia para o backend): expor a URL direta da
        // origem convidaria acesso fora da borda, onde o
        // X-Forwarded-For e forjavel (ver docs/edge-proxy.md).
        this.frontBaseUrl = stripTrailingSlash(appProperties.frontBaseUrl());
        // Confirmação de conta cai na página do front (#1057), como
        // a recuperação de senha: a página chama o endpoint por
        // baixo e mostra o desfecho com a cara do produto — o link
        // direto na API devolvia texto puro/JSON cru no navegador.
        this.urlConfirmAccount = frontBaseUrl + "/confirmar-email/";
        this.urlResetPassword = frontBaseUrl + "/reset-password/";
        String urlReactivate = frontBaseUrl + "/reativar-conta/confirmar?token=";
        String urlReactivatePage = frontBaseUrl + "/reativar-conta";
        String urlEmailChangeRelease = frontBaseUrl + "/confirmar-troca-email/";
        String urlEmailChangeConfirm = frontBaseUrl + "/confirmar-novo-email/";
        this.notificationTemplateId = brevoProperties == null ? null : brevoProperties.notificationTemplateId();
        this.delivery = new EmailDelivery(this.providers, meters, budget, tracer);
        this.digestSender = new NotificationDigestSender(this.delivery, appProperties, brevoProperties);
        this.accountSender = new AccountEmailSender(
                tokenService,
                userService,
                this.delivery,
                frontBaseUrl,
                urlConfirmAccount,
                urlResetPassword,
                urlReactivate,
                urlReactivatePage,
                urlEmailChangeRelease,
                urlEmailChangeConfirm);
    }

    /**
     * Envio de sistema: nenhum e-mail é persistido (a tabela _email e a
     * superfície /emails saíram na #750 — decisão de não guardar
     * e-mails); o objeto é só os três valores do envio, em memória.
     */
    @Async
    public void sendSystemEmail(String emailTo, String subject, String content) {
        userService.findByEmailIgnoreCase(emailTo);
        try {
            delivery.deliver(null, emailTo, subject, content, EmailBudget.Priority.ESSENTIAL);
        } catch (Exception e) {
            log.error("Failed to send system email with subject {}", subject, e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    /** E-mails de conta vivem no AccountEmailSender (split por tipo de envio). */
    @Async
    public void sendAccountConfirmation(User user) {
        accountSender.sendAccountConfirmation(user);
    }

    @Async
    public void sendResetPassword(User user) {
        accountSender.sendResetPassword(user);
    }

    /** Liberação da troca de e-mail (#1057): token de 1h ao e-mail atual. */
    public void sendEmailChangeRelease(User user) {
        accountSender.sendEmailChangeRelease(user);
    }

    /** Confirmação da troca de e-mail (#1057): token de 1h ao e-mail novo. */
    public void sendEmailChangeConfirmation(User user) {
        accountSender.sendEmailChangeConfirmation(user);
    }

    /** Reativacao de conta excluida (#763): token de 1h para o e-mail. */
    @Async
    public void sendReactivation(String email, String username) {
        accountSender.sendReactivation(email, username);
    }

    /** Aviso de exclusao com a janela de 30 dias (#763). */
    @Async
    public void sendAccountDeleted(String email, String username) {
        accountSender.sendAccountDeleted(email, username);
    }

    @Async
    public record NotificationDigestItem(String text, java.util.UUID postPublicId, java.util.UUID commentPublicId) {}

    public boolean sendNotificationDigestItems(DigestRecipient user, java.util.List<NotificationDigestItem> items) {
        return digestSender.sendNotificationDigestItems(
                user,
                items.stream()
                        .map(item -> new NotificationDigestSender.NotificationDigestItem(
                                item.text(), item.postPublicId(), item.commentPublicId()))
                        .toList());
    }

    public boolean canDeliverToAnyRecipient() {
        return delivery.canDeliverToAnyRecipient();
    }

    private static String stripTrailingSlash(String url) {
        return url != null && url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
