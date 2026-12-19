package com.myportfy.media.infrastructure.email;
import com.myportfy.media.domain.Email;

import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.mail.MailProperties;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Fallback final de e-mail: Google SMTP (spring.mail.*).
 *
 * <p>Hosts free como o Render bloqueiam as portas SMTP, então em
 * produção quem entrega é um provedor de API HTTPS (Brevo/Resend);
 * o SMTP serve ao ambiente local e a hosts com SMTP liberado.
 *
 * <p>{@link #isConfigured()} é sempre true de propósito: sem nenhum
 * provedor de API, a tentativa de envio pelo SMTP acontece como
 * antes. Quem diz se a entrega é confiável é
 * {@link #canDeliverToAnyRecipient()} (usuário SMTP presente).
 */
@Component
@Slf4j
public class SmtpEmailProvider implements EmailProvider {

    private final JavaMailSender emailSender;
    private final String mailUsername;

    public SmtpEmailProvider(JavaMailSender emailSender, MailProperties mailProperties) {
        this.emailSender = emailSender;
        this.mailUsername = mailProperties.getUsername();
    }

    @Override
    public String name() {
        return "smtp";
    }

    /** Último da fila: só entrega quando nenhum provedor de API está configurado. */
    @Override
    public int priority() {
        return 30;
    }

    @Override
    public boolean isConfigured() {
        return true;
    }

    @Override
    public boolean canDeliverToAnyRecipient() {
        return StringUtils.hasText(mailUsername);
    }

    @Override
    public void send(EmailMessage message) throws Exception {
        MimeMessage mimeMessage = emailSender.createMimeMessage();
        MimeMessageHelper mail = new MimeMessageHelper(mimeMessage, "utf-8");
        if (message.replyTo() != null) {
            mail.setFrom(message.replyTo());
        }
        mail.setTo(message.to());
        mail.setSubject(message.subject());
        mail.setText(message.html(), true);
        emailSender.send(mimeMessage);
        log.info("Email sent via SMTP to: {}", message.to());
    }
}
