package com.myportfy.media.infrastructure.email;
import com.myportfy.media.infrastructure.email.EmailMessage;
import com.myportfy.media.infrastructure.email.SmtpEmailProvider;

import org.springframework.boot.autoconfigure.mail.MailProperties;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SmtpEmailProviderTest {

    @Test
    void sendsMimeMessageWithAuthorAsFrom() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        SmtpEmailProvider provider = new SmtpEmailProvider(mailSender, mailProperties("conta@example.com"));

        provider.send(new EmailMessage(
                "author@example.com", "user@example.com", "Assunto", "<p>oi</p>"));

        verify(mailSender).send(mimeMessage);
        assertTrue(provider.canDeliverToAnyRecipient());
    }

    @Test
    void semUsuarioSmtpNaoPrometeEntregaMasContinuaFallback() {
        SmtpEmailProvider provider =
                new SmtpEmailProvider(mock(JavaMailSender.class), mailProperties(""));

        // Fallback final: sempre selecionável, mas sem usuário SMTP
        // configurado o cadastro não pode prometer o e-mail.
        assertTrue(provider.isConfigured());
        assertFalse(provider.canDeliverToAnyRecipient());
    }

    private static MailProperties mailProperties(String username) {
        MailProperties properties = new MailProperties();
        properties.setUsername(username);
        return properties;
    }
}
