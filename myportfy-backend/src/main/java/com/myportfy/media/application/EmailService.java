package com.myportfy.media.application;

import com.myportfy.media.api.EmailMapper;

import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.media.domain.Email;
import com.myportfy.identity.domain.User;
import com.myportfy.media.api.EmailDto;
import com.myportfy.media.infrastructure.EmailRepository;
import com.myportfy.identity.application.ConfirmationTokenService;
import com.myportfy.identity.application.UserService;
import com.myportfy.media.infrastructure.BrevoProperties;
import com.myportfy.media.infrastructure.email.EmailHtml;
import com.myportfy.media.infrastructure.email.EmailMessage;
import com.myportfy.media.infrastructure.email.EmailProvider;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.EmailException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import lombok.extern.slf4j.Slf4j;
import com.myportfy.shared.infrastructure.config.AppProperties;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static com.myportfy.media.domain.StatusEmail.ERROR;
import static com.myportfy.media.domain.StatusEmail.SENT;
import static com.myportfy.media.infrastructure.email.EmailHtml.*;
import static java.time.LocalDateTime.now;

@Service
@Slf4j
public class EmailService {

    private final String EMAIL_NOT_FOUND_MESSAGE = "Nenhum email encontrado.";
    private final String AUTHORIZATION_EXCEPTION_MESSAGE = "Você precisa confirmar sua conta para enviar emails!";
    private final String EMAIL_EXCEPTION_MESSAGE = "Houve um erro ao tentar enviar este email...";

    private final EmailRepository emailRepository;
    private final UserService userService;
    private final ConfirmationTokenService tokenService;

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

    public EmailService(EmailRepository emailRepository,
                            UserService userService,
                            ConfirmationTokenService tokenService,
                            List<EmailProvider> providers,
                            AppProperties appProperties,
                            MeterRegistry meters,
                            Tracer tracer) {
        this(emailRepository, userService, tokenService, providers,
                appProperties, meters, new EmailBudget(300,
                        java.time.Clock.system(java.time.ZoneId.of("America/Sao_Paulo"))), tracer,
                new BrevoProperties("", null, 0L));
    }

    @org.springframework.beans.factory.annotation.Autowired
    public EmailService(EmailRepository emailRepository,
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
        this.tokenService = tokenService;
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
        this.notificationTemplateId = brevoProperties == null
                ? null : brevoProperties.notificationTemplateId();
    }


    @Transactional(readOnly = true)
    public Page<EmailDto> findAll(Pageable pageable) {
        log.info("Fetching all emails");
        return emailRepository.findAll(pageable).map(EmailMapper::toDto);
    }

    @Transactional(readOnly = true)
    public EmailDto findDtoById(Long id) { return EmailMapper.toDto(findById(id)); }

    @Transactional(readOnly = true)
    public Email findById(Long id) {
        Optional<Email> email = emailRepository.findById(id);
        log.info("Fetching email by id: {}",id);
        return email.orElseThrow(() -> {
            log.error("Email with id {} not found.", id);
            return new ObjectNotFoundException(EMAIL_NOT_FOUND_MESSAGE);
        });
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
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(20), user,
                TokenPurpose.ACCOUNT_CONFIRMATION));
        log.info("Sending confirmation email to: {}", user.getEmail());
        sendSystemEmail(new Email(
                user.getEmail(),
                "Confirmação de conta",
                buildEmailConfirmAccount(user.getUsername(),urlConfirmAccount + token )));
    }

    public void sendPasswordUpdateConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        log.info("Sending password update confirmation email to: {}", user.getEmail());
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(15), user,
                TokenPurpose.PASSWORD_UPDATE));

        sendSystemEmail(new Email(
                user.getEmail(),
                "Confirme sua atualização de senha",
                buildEmailUpdatePassword(user.getUsername(), token)));
    }

    @Async
    public void sendResetPassword(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(10), user,
                TokenPurpose.PASSWORD_RESET));
        log.info("Sending password reset confirmation email to: {}", user.getEmail());

        sendSystemEmail(new Email(
                user.getEmail(),
                "Recuperar conta",
                buildEmailResetPassword(user.getUsername(), urlResetPassword + token)));
    }

    @Async
    public void sendSystemEmail(Email email) {
        userService.findByEmailIgnoreCase(email.getEmailTo());
        try {
            deliver(null, email.getEmailTo(), email.getSubject(), email.getContent(), EmailBudget.Priority.ESSENTIAL);
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    @Async
    public void sendSystemEmailUserDisabled(Email email) {
        try {
            deliver(null, email.getEmailTo(), email.getSubject(), email.getContent(), EmailBudget.Priority.ESSENTIAL);
            log.info("Sending email to deactivated user: {}", email.getEmailTo());
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException("Falha ao enviar email");
        }
    }

    @Async
    public void sendEmailReactivateUser(String email) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(30), email,
                TokenPurpose.ACCOUNT_REACTIVATION));
        log.info("Sending account reactivation email to: {}", email);
        sendSystemEmailUserDisabled(new Email(
                email,
                "Reative sua conta",
                buildEmailReactivateUser(urlReactivateAccount + token)));
    }

    /** Linha do digest com o alvo do deep link (post e, se houver, comentário). */
    public record NotificationDigestItem(String text, Long postId, Long commentId) {
    }

    public boolean sendNotificationDigest(User user, java.util.List<String> lines) {
        return sendNotificationDigestItems(user, lines.stream()
                .map(line -> new NotificationDigestItem(line, null, null))
                .toList());
    }

    /**
     * Digest de notificações não vistas: e-mail menta/navy com deep
     * link por item (post/comentário) e botão para as notificações.
     * Com {@code BREVO_NOTIFICATION_TEMPLATE_ID} configurado, o Brevo
     * usa o template editável no painel (variáveis abaixo) e o HTML
     * do código vira fallback se o template for rejeitado; sem a env,
     * o HTML do código é o envio.
     *
     * Variáveis do template: {@code recipientName},
     * {@code notificationCount}, {@code notifications} (lista de
     * {@code text}/{@code url}), {@code notificationsUrl} e
     * {@code deepLink} (primeiro item, ou as notificações).
     */
    public boolean sendNotificationDigestItems(User user,
                                               java.util.List<NotificationDigestItem> items) {
        String notificationsUrl = frontBaseUrl + "/feed?notifications=1";
        java.util.List<EmailHtml.DigestItem> digestItems = items.stream()
                .map(item -> new EmailHtml.DigestItem(item.text(), deepLink(item)))
                .toList();
        String html = EmailHtml.buildNotificationDigest(
                user.getFullName(), digestItems, notificationsUrl);
        java.util.Map<String, Object> params = new java.util.LinkedHashMap<>();
        params.put("recipientName",
                user.getFullName() == null ? "" : user.getFullName());
        params.put("notificationCount", digestItems.size());
        params.put("notifications", digestItems.stream()
                .map(item -> java.util.Map.of(
                        "text", item.text(),
                        "url", item.url() == null ? notificationsUrl : item.url()))
                .toList());
        params.put("notificationsUrl", notificationsUrl);
        params.put("deepLink", digestItems.stream()
                .map(EmailHtml.DigestItem::url)
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElse(notificationsUrl));
        try {
            if (!deliver(null, user.getEmail(), "Suas notificações no My-Portfy", html,
                    EmailBudget.Priority.NON_ESSENTIAL, notificationTemplateId, params)) {
                log.warn("Notification digest adiado pelo orçamento diário de e-mail");
                return false;
            }
            return true;
        } catch (Exception e) {
            log.error("Failed to send notification digest to {}", user.getEmail(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    private static String stripTrailingSlash(String url) {
        return url != null && url.endsWith("/")
                ? url.substring(0, url.length() - 1) : url;
    }

    private String deepLink(NotificationDigestItem item) {
        if (item.postId() == null) {
            return null;
        }
        String url = frontBaseUrl + "/post/" + item.postId();
        return item.commentId() == null ? url : url + "?comment=" + item.commentId();
    }

    public boolean canDeliverToAnyRecipient() {
        // Quem decide é o provedor que entregaria: se ele só entrega
        // ao dono da conta (domínio de teste) ou não tem remetente
        // válido, o cadastro não pode prometer o e-mail.
        return activeProvider()
                .map(EmailProvider::canDeliverToAnyRecipient)
                .orElse(false);
    }

    /**
     * Entrega pelo primeiro provedor configurado, na ordem de
     * prioridade (hoje Brevo > Resend > SMTP).
     */
    private boolean deliver(String from, String to, String subject, String html,
                            EmailBudget.Priority priority) throws Exception {
        return deliver(from, to, subject, html, priority, null, java.util.Map.of());
    }

    private boolean deliver(String from, String to, String subject, String html,
                            EmailBudget.Priority priority, Long templateId,
                            java.util.Map<String, Object> params) throws Exception {
        if (!budget.tryReserve(priority)) {
            if (priority == EmailBudget.Priority.ESSENTIAL) {
                throw new EmailException("Limite diário de e-mails atingido. Tente novamente amanhã.");
            }
            return false;
        }
        // Métrica do provedor: nome fechado (brevo/resend/smtp/none),
        // operação e desfecho — nunca destinatário nem conteúdo.
        Timer.Sample sample = Timer.start(meters);
        // Span filho da request: provedor/operação/desfecho, nunca
        // destinatário ou conteúdo da mensagem.
        Span span = tracer.nextSpan().name("provider email_send")
                .tag("provider.operation", "email_send").start();
        String providerName = "none";
        String outcome = "failure";
        try (var scope = tracer.withSpan(span)) {
            EmailProvider provider = activeProvider()
                    .orElseThrow(() -> new IllegalStateException(
                            "Nenhum provedor de e-mail configurado"));
            providerName = provider.name() != null ? provider.name() : "unknown";
            provider.send(new EmailMessage(from, to, subject, html, templateId, params));
            outcome = "success";
        } finally {
            span.tag("provider.name", providerName)
                    .tag("provider.outcome", outcome).end();
            sample.stop(Timer.builder("myportfy.provider.requests")
                    .description("Chamadas a provedores externos por desfecho")
                    .tag("provider", providerName)
                    .tag("operation", "email_send")
                    .tag("outcome", outcome)
                    .register(meters));
        }
        return true;
    }

    private Optional<EmailProvider> activeProvider() {
        return providers.stream()
                .filter(EmailProvider::isConfigured)
                .findFirst();
    }

}
