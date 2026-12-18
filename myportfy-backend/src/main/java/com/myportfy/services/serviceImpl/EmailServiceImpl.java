package com.myportfy.services.serviceImpl;

import com.myportfy.domain.ConfirmationToken;
import com.myportfy.domain.Email;
import com.myportfy.domain.User;
import com.myportfy.dto.email.EmailDto;
import com.myportfy.repositories.EmailRepository;
import com.myportfy.services.IConfirmationTokenService;
import com.myportfy.services.IEmailService;
import com.myportfy.services.IUserService;
import com.myportfy.services.email.BrevoEmailClient;
import com.myportfy.services.email.ResendEmailClient;
import com.myportfy.services.exceptions.AuthorizationException;
import com.myportfy.services.exceptions.EmailException;
import com.myportfy.services.exceptions.ObjectNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.transaction.annotation.Transactional;

import jakarta.mail.internet.MimeMessage;
import java.util.Optional;
import java.util.UUID;

import static com.myportfy.domain.enums.StatusEmail.ERROR;
import static com.myportfy.domain.enums.StatusEmail.SENT;
import static com.myportfy.utils.emailTemplates.EmailHtml.*;
import static java.time.LocalDateTime.now;

@Service
@Slf4j
public class EmailServiceImpl implements IEmailService {

    private final String EMAIL_NOT_FOUND_MESSAGE = "Nenhum email encontrado.";
    private final String AUTHORIZATION_EXCEPTION_MESSAGE = "Você precisa confirmar sua conta para enviar emails!";
    private final String EMAIL_EXCEPTION_MESSAGE = "Houve um erro ao tentar enviar este email... 😥";

    @Autowired
    private EmailRepository emailRepository;
    @Autowired
    private JavaMailSender emailSender;
    @Autowired
    private IUserService userService;
    @Autowired
    private IConfirmationTokenService tokenService;
    @Autowired
    private ModelMapper modelMapper;
    @Autowired
    private BrevoEmailClient brevoEmailClient;
    @Autowired
    private ResendEmailClient resendEmailClient;

    @Value("${BaseURL}/users/confirm-account?token=")
    private String URL_CONFIRM_ACCOUNT;
    @Value("${BaseURL}/users/reactivate-user?token=")
    private String URL_REACTIVATE_ACCOUNT;
    @Value("${FrontBaseURL}/reset-password/")
    private String URL_RESET_PASSWORD;
    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Override
    @Transactional(readOnly = true)
    public Page<EmailDto> findAll(Pageable pageable) {
        log.info("Fetching all emails");
        return emailRepository.findAll(pageable).map(x -> modelMapper.map(x, EmailDto.class));
    }

    @Override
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
    @Override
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
    @Override
    public synchronized void sendAccountConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(20), user));
        log.info("Sending confirmation email to: {}", user.getEmail());
        sendSystemEmail(new Email(
                user.getEmail(),
                "Confirmação de conta",
                buildEmailConfirmAccount(user.getUsername(),URL_CONFIRM_ACCOUNT + token )));
    }

    @Override
    public void sendPasswordUpdateConfirmation(User user) {
        String token = UUID.randomUUID().toString();
        log.info("Sending password update confirmation email to: {}", user.getEmail());
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(15), user));

        sendSystemEmail(new Email(
                user.getEmail(),
                "Confirme sua atualização de senha",
                buildEmailUpdatePassword(user.getUsername(), token)));
    }

    @Override
    @Async
    public void sendResetPassword(User user) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(10), user));
        log.info("Sending password reset confirmation email to: {}", user.getEmail());

        sendSystemEmail(new Email(
                user.getEmail(),
                "Recuperar conta",
                buildEmailResetPassword(user.getUsername(), URL_RESET_PASSWORD + token)));
    }

    @Override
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

    @Override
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

    @Override
    @Async
    public void sendEmailReactivateUser(String email) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(token, now().plusMinutes(30), email));
        log.info("Sending account reactivation email to: {}", email);
        sendSystemEmailUserDisabled(new Email(
                email,
                "Reative sua conta",
                buildEmailReactivateUser(URL_REACTIVATE_ACCOUNT + token)));
    }

    @Override
    public boolean canDeliverToAnyRecipient() {
        if (brevoEmailClient.isConfigured()) {
            // Brevo com sender verificado entrega a qualquer destinatário;
            // com o remetente de teste/inválido, a API rejeitaria o envio.
            return brevoEmailClient.hasDeliverableSender();
        }
        if (resendEmailClient.isConfigured()) {
            // Domínio de teste do Resend só entrega ao dono da conta:
            // o envio "funciona", mas não chega ao usuário cadastrado.
            return !resendEmailClient.usesTestDomainSender();
        }
        // Fallback SMTP: sem usuário configurado não há entrega.
        return StringUtils.hasText(mailUsername);
    }

    /**
     * Entrega o e-mail pelo provedor configurado, nesta prioridade: Brevo
     * (API HTTPS, sender verificado sem domínio próprio) quando
     * BREVO_API_KEY está presente; Resend (API HTTPS) quando RESEND_API_KEY
     * está presente — necessário em hosts que bloqueiam SMTP, como o Render
     * free — e Google SMTP nos demais casos.
     */
    private void deliver(String from, String to, String subject, String html) throws Exception {
        if (brevoEmailClient.isConfigured()) {
            brevoEmailClient.send(to, subject, html, from);
            return;
        }
        if (resendEmailClient.isConfigured()) {
            resendEmailClient.send(to, subject, html, from);
            return;
        }
        MimeMessage mimeMessage = emailSender.createMimeMessage();
        MimeMessageHelper mail = new MimeMessageHelper(mimeMessage, "utf-8");
        if (from != null) {
            mail.setFrom(from);
        }
        mail.setTo(to);
        mail.setSubject(subject);
        mail.setText(html, true);
        emailSender.send(mimeMessage);
    }
}
