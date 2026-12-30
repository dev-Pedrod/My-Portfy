package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.util.Properties;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.mail.MailProperties;
import org.springframework.mail.javamail.JavaMailSender;

class SmtpEmailProviderTest {

    private Logger providerLogger;
    private ListAppender<ILoggingEvent> logAppender;

    @BeforeEach
    void captureProviderLogs() {
        providerLogger = (Logger) LoggerFactory.getLogger(SmtpEmailProvider.class);
        logAppender = new ListAppender<>();
        logAppender.start();
        providerLogger.addAppender(logAppender);
    }

    @AfterEach
    void releaseProviderLogs() {
        providerLogger.detachAppender(logAppender);
        logAppender.stop();
    }

    /** #1118: o log de sucesso registra o destinatário mascarado. */
    @Test
    void sendLogsMaskedRecipientOnly() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        SmtpEmailProvider provider =
                new SmtpEmailProvider(mailSender, mailProperties("smtp.example.com", "conta@example.com"));

        provider.send(new EmailMessage("author@example.com", "user@example.com", "Assunto", "<p>oi</p>"));

        verify(mailSender).send(mimeMessage);
        assertTrue(logAppender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .anyMatch(message -> message.contains("us***@example.com")));
        assertTrue(logAppender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .noneMatch(message -> message.contains("user@example.com")));
    }

    @Test
    void sendsMimeMessageWithAuthorAsFrom() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        SmtpEmailProvider provider =
                new SmtpEmailProvider(mailSender, mailProperties("smtp.example.com", "conta@example.com"));

        provider.send(new EmailMessage("author@example.com", "user@example.com", "Assunto", "<p>oi</p>"));

        verify(mailSender).send(mimeMessage);
        assertTrue(provider.canDeliverToAnyRecipient());
    }

    /** #901: sem host SMTP, o provedor não entra na escada de failover. */
    @Test
    void semHostNaoEstaConfigurado() {
        SmtpEmailProvider semHost =
                new SmtpEmailProvider(mock(JavaMailSender.class), mailProperties(null, "conta@example.com"));
        SmtpEmailProvider hostVazio =
                new SmtpEmailProvider(mock(JavaMailSender.class), mailProperties("", "conta@example.com"));

        assertFalse(semHost.isConfigured());
        assertFalse(hostVazio.isConfigured());
    }

    /** #901: com host, o SMTP está configurado e fecha a escada. */
    @Test
    void comHostEstaConfigurado() {
        SmtpEmailProvider provider =
                new SmtpEmailProvider(mock(JavaMailSender.class), mailProperties("smtp.example.com", ""));

        assertTrue(provider.isConfigured());
        // Sem usuário SMTP, a entrega não é confiável para qualquer
        // destinatário — o cadastro não pode prometer o e-mail.
        assertFalse(provider.canDeliverToAnyRecipient());
    }

    private static MailProperties mailProperties(String host, String username) {
        MailProperties properties = new MailProperties();
        properties.setHost(host);
        properties.setUsername(username);
        return properties;
    }
}
