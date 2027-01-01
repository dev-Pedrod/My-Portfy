package com.myportfy.email.infrastructure;

import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.mail.MailProperties;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Fallback final de e-mail: SMTP genérico (spring.mail.*).
 *
 * <p>Hosts free como o Render bloqueiam as portas SMTP, então em
 * produção quem entrega é um provedor de API HTTPS (Brevo/Resend);
 * o SMTP serve ao ambiente local e a hosts com SMTP liberado.
 *
 * <p>{@link #isConfigured()} reflete a configuração real (#901): sem
 * host SMTP ({@code spring.mail.host} vazio), o provedor nem entra
 * na escada de failover — tentar um SMTP inexistente pagaria os
 * timeouts de conexão e a {@code MailException} resultante
 * mascararia a recusa por cota dos provedores de API. Quem diz se
 * a entrega é confiável é {@link #canDeliverToAnyRecipient()}
 * (usuário SMTP presente).
 */
@Component
@Slf4j
public class SmtpEmailProvider implements EmailProvider {

    private final JavaMailSender emailSender;
    private final String mailHost;
    private final String mailUsername;

    public SmtpEmailProvider(JavaMailSender emailSender, MailProperties mailProperties) {
        this.emailSender = emailSender;
        this.mailHost = mailProperties.getHost();
        this.mailUsername = mailProperties.getUsername();
    }

    @Override
    public String name() {
        return "smtp";
    }

    /** Último da fila: o degrau final da escada de failover. */
    @Override
    public int priority() {
        return 30;
    }

    @Override
    public boolean isConfigured() {
        return StringUtils.hasText(mailHost);
    }

    @Override
    public boolean canDeliverToAnyRecipient() {
        return StringUtils.hasText(mailUsername);
    }

    @Override
    public void send(EmailMessage message) throws Exception {
        MimeMessage mimeMessage = emailSender.createMimeMessage();
        boolean multipart = StringUtils.hasText(message.text());
        MimeMessageHelper mail = new MimeMessageHelper(mimeMessage, multipart, "utf-8");
        if (message.replyTo() != null) {
            mail.setFrom(message.replyTo());
        }
        mail.setTo(message.to());
        mail.setSubject(message.subject());
        if (multipart) {
            // multipart/alternative: texto puro e HTML da mesma
            // mensagem (#1219).
            mail.setText(message.text(), message.html());
        } else {
            mail.setText(message.html(), true);
        }
        emailSender.send(mimeMessage);
        log.info("Email sent via SMTP to: {}", EmailAddressMask.mask(message.to()));
    }
}
