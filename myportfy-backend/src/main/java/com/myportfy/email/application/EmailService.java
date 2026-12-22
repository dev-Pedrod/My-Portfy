package com.myportfy.email.application;

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.email.api.response.EmailMapper;
import com.myportfy.email.api.response.EmailResponse;
import com.myportfy.email.domain.Email;
import com.myportfy.email.infrastructure.BrevoProperties;
import com.myportfy.email.infrastructure.EmailProvider;
import com.myportfy.email.infrastructure.EmailRepository;
import com.myportfy.platform.infrastructure.config.AppProperties;
import com.myportfy.shared.domain.EmailException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.tracing.Tracer;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class EmailService {

    private final String EMAIL_NOT_FOUND_MESSAGE = "Nenhum email encontrado.";
    private final String AUTHORIZATION_EXCEPTION_MESSAGE = "Você precisa confirmar sua conta para enviar emails!";
    private final String EMAIL_EXCEPTION_MESSAGE = "Houve um erro ao tentar enviar este email...";

    private final EmailRepository emailRepository;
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
    private final String urlReactivateAccount;
    private final String urlResetPassword;
    private final String frontBaseUrl;
    private final Long notificationTemplateId;
    private final EmailDelivery delivery;
    private final NotificationDigestSender digestSender;
    private final AccountEmailSender accountSender;

    public EmailService(
            EmailRepository emailRepository,
            UserService userService,
            ConfirmationTokenService tokenService,
            List<EmailProvider> providers,
            AppProperties appProperties,
            MeterRegistry meters,
            Tracer tracer) {
        this(
                emailRepository,
                userService,
                tokenService,
                providers,
                appProperties,
                meters,
                new EmailBudget(300, java.time.Clock.system(java.time.ZoneId.of("America/Sao_Paulo"))),
                tracer,
                new BrevoProperties("", null, 0L));
    }

    @org.springframework.beans.factory.annotation.Autowired
    public EmailService(
            EmailRepository emailRepository,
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
        this.emailRepository = emailRepository;
        this.userService = userService;
        this.providers = providers.stream()
                .sorted(Comparator.comparingInt(EmailProvider::priority))
                .toList();
        // Links de e-mail sempre pelo dominio publico do front
        // (/api/... proxeia para o backend): expor a URL direta da
        // origem convidaria acesso fora da borda, onde o
        // X-Forwarded-For e forjavel (ver docs/edge-proxy.md).
        this.frontBaseUrl = stripTrailingSlash(appProperties.frontBaseUrl());
        this.urlConfirmAccount = frontBaseUrl + "/api/users/confirm-account?token=";
        this.urlReactivateAccount = frontBaseUrl + "/api/users/reactivate-user?token=";
        this.urlResetPassword = frontBaseUrl + "/reset-password/";
        this.notificationTemplateId = brevoProperties == null ? null : brevoProperties.notificationTemplateId();
        this.delivery = new EmailDelivery(this.providers, meters, budget, tracer);
        this.digestSender = new NotificationDigestSender(this.delivery, appProperties, brevoProperties);
        this.accountSender = new AccountEmailSender(
                tokenService, userService, this.delivery, urlConfirmAccount, urlReactivateAccount, urlResetPassword);
    }

    @Transactional(readOnly = true)
    public Page<EmailResponse> findAll(Pageable pageable) {
        log.info("Fetching all emails");
        return emailRepository.findAll(pageable).map(EmailMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public EmailResponse findResponseById(Long id) {
        return EmailMapper.toResponse(findById(id));
    }

    @Transactional(readOnly = true)
    public Email findById(Long id) {
        Optional<Email> email = emailRepository.findById(id);
        log.info("Fetching email by id: {}", id);
        return email.orElseThrow(() -> {
            log.error("Email with id {} not found.", id);
            return new ObjectNotFoundException(EMAIL_NOT_FOUND_MESSAGE);
        });
    }

    @Async
    public void sendSystemEmail(Email email) {
        userService.findByEmailIgnoreCase(email.getEmailTo());
        try {
            delivery.deliver(
                    null, email.getEmailTo(), email.getSubject(), email.getContent(), EmailBudget.Priority.ESSENTIAL);
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    @Async
    public void sendSystemEmailUserDisabled(Email email) {
        try {
            delivery.deliver(
                    null, email.getEmailTo(), email.getSubject(), email.getContent(), EmailBudget.Priority.ESSENTIAL);
            log.info("Sending email to deactivated user: {}", email.getEmailTo());
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException("Falha ao enviar email");
        }
    }

    /** E-mails de conta vivem no AccountEmailSender (split por tipo de envio). */
    public void sendAccountConfirmation(User user) {
        accountSender.sendAccountConfirmation(user);
    }

    public void sendPasswordUpdateConfirmation(User user) {
        accountSender.sendPasswordUpdateConfirmation(user);
    }

    @Async
    public void sendResetPassword(User user) {
        accountSender.sendResetPassword(user);
    }

    @Async
    public void sendEmailReactivateUser(String email) {
        accountSender.sendEmailReactivateUser(email);
    }

    public record NotificationDigestItem(String text, Long postId, Long commentId) {}

    public boolean sendNotificationDigest(User user, java.util.List<String> lines) {
        return digestSender.sendNotificationDigest(user, lines);
    }

    public boolean sendNotificationDigestItems(User user, java.util.List<NotificationDigestItem> items) {
        return digestSender.sendNotificationDigestItems(
                user,
                items.stream()
                        .map(item -> new NotificationDigestSender.NotificationDigestItem(
                                item.text(), item.postId(), item.commentId()))
                        .toList());
    }

    public boolean canDeliverToAnyRecipient() {
        return delivery.canDeliverToAnyRecipient();
    }

    private static String stripTrailingSlash(String url) {
        return url != null && url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
