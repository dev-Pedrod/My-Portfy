package com.myportfy.services;

import com.myportfy.domain.Email;
import com.myportfy.services.email.ResendEmailClient;
import com.myportfy.services.exceptions.EmailException;
import com.myportfy.services.serviceImpl.EmailServiceImpl;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EmailProviderSelectionTest {

    private EmailServiceImpl service;
    private JavaMailSender mailSender;
    private ResendEmailClient resend;

    @BeforeEach
    void setUp() {
        service = new EmailServiceImpl();
        mailSender = mock(JavaMailSender.class);
        resend = mock(ResendEmailClient.class);
        ReflectionTestUtils.setField(service, "emailSender", mailSender);
        ReflectionTestUtils.setField(service, "resendEmailClient", resend);
        ReflectionTestUtils.setField(service, "userService", mock(IUserService.class));
    }

    @Test
    void usesResendWhenApiKeyConfigured() {
        when(resend.isConfigured()).thenReturn(true);

        service.sendSystemEmail(new Email("user@example.com", "Assunto", "<p>oi</p>"));

        verify(resend).send("user@example.com", "Assunto", "<p>oi</p>", null);
        verify(mailSender, never()).send(org.mockito.ArgumentMatchers.any(MimeMessage.class));
    }

    @Test
    void fallsBackToSmtpWithoutApiKey() {
        when(resend.isConfigured()).thenReturn(false);
        MimeMessage mimeMessage = new MimeMessage(jakarta.mail.Session.getInstance(new java.util.Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);

        service.sendSystemEmail(new Email("user@example.com", "Assunto", "<p>oi</p>"));

        verify(mailSender).send(mimeMessage);
        verify(resend, never()).send(
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.any());
    }

    @Test
    void resendFailureBecomesEmailException() {
        when(resend.isConfigured()).thenReturn(true);
        org.mockito.Mockito.doThrow(new RuntimeException("api down"))
                .when(resend).send(
                        org.mockito.ArgumentMatchers.anyString(),
                        org.mockito.ArgumentMatchers.anyString(),
                        org.mockito.ArgumentMatchers.anyString(),
                        org.mockito.ArgumentMatchers.any());

        assertThrows(EmailException.class,
                () -> service.sendSystemEmail(new Email("user@example.com", "Assunto", "<p>oi</p>")));
    }
}
