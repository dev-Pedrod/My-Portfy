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
    private final String urlConfirmAccount;
    private final String urlReactivateAccount;
    private final String urlResetPassword;

    public EmailService(EmailRepository emailRepository,
                            UserService userService,
                            ConfirmationTokenService tokenService,
                            List<EmailProvider> providers,
                            AppProperties appProperties) {
        this.emailRepository = emailRepository;
        this.userService = userService;
        this.tokenService = tokenService;
        this.providers = providers.stream()
                .sorted(Comparator.comparingInt(EmailProvider::priority))
                .toList();
        this.urlConfirmAccount = appProperties.baseUrl() + "/users/confirm-account?token=";
        this.urlReactivateAccount = appProperties.baseUrl() + "/users/reactivate-user?token=";
        this.urlResetPassword = appProperties.frontBaseUrl() + "/reset-password/";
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

    @Transactional
    @Async
    public void sendPrivateEmail(Email object, User author) {
        object.setCreatedAt(now());

        if(!author.getIsEmailEnabled()) {
            log.error("Authorization exception for user {} on send private email", author.getUsername());
            throw new AuthorizationException(AUTHORIZATION_EXCEPTION_MESSAGE);
        }
        userService.findByEmailIgnoreCase(object.getEmailTo());

        try {
            log.info("Sending email from {} to: {}", object.getEmailFrom(), object.getEmailTo());
            deliver(object.getEmailFrom(), object.getEmailTo(), object.getSubject(),
                    "<h1>Você recebeu um email de: "+object.getEmailFrom()+"</h1>" + object.getContent());
            object.setStatusEmail(SENT);

        } catch (Exception e) {
            object.setStatusEmail(ERROR);
            log.error("Failed to send email", e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        } finally {
                emailRepository.save(object);
        }
    }

    /**
     * Síncrono de propósito (sem @Async): quem chama no cadastro precisa
     * saber se o envio falhou para responder com honestidade
     * (emailConfirmationSent). O custo é o cadastro esperar o provedor.
     */
    public synchronized void sendAccountConfirmation(User user) {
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
            deliver(null, email.getEmailTo(), email.getSubject(), email.getContent());
        } catch (Exception e) {
            log.error("Failed to send system email to {}", email.getEmailTo(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    @Async
    public void sendSystemEmailUserDisabled(Email email) {
        try {
            deliver(null, email.getEmailTo(), email.getSubject(), email.getContent());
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

    public void sendNotificationDigest(User user, java.util.List<String> lines) {
        StringBuilder html = new StringBuilder("<p>Você tem notificações não vistas no My-Portfy:</p><ul>");
        for (String line : lines) {
            html.append("<li>").append(line.replace("<", "&lt;")).append("</li>");
        }
        html.append("</ul><p>Entre no site para ver tudo.</p>");
        try {
            deliver(null, user.getEmail(), "Suas notificações no My-Portfy", html.toString());
        } catch (Exception e) {
            log.error("Failed to send notification digest to {}", user.getEmail(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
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
    private void deliver(String from, String to, String subject, String html) throws Exception {
        EmailProvider provider = activeProvider()
                .orElseThrow(() -> new IllegalStateException(
                        "Nenhum provedor de e-mail configurado"));
        provider.send(new EmailMessage(from, to, subject, html));
    }

    private Optional<EmailProvider> activeProvider() {
        return providers.stream()
                .filter(EmailProvider::isConfigured)
                .findFirst();
    }

}
