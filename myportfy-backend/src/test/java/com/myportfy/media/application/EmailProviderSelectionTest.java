package com.myportfy.media.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.identity.application.ConfirmationTokenService;
import com.myportfy.identity.application.UserService;
import com.myportfy.identity.domain.User;
import com.myportfy.media.domain.Email;
import com.myportfy.media.infrastructure.EmailRepository;
import com.myportfy.media.infrastructure.email.BrevoEmailProvider;
import com.myportfy.media.infrastructure.email.EmailMessage;
import com.myportfy.media.infrastructure.email.EmailProvider;
import com.myportfy.media.infrastructure.email.ResendEmailProvider;
import com.myportfy.media.infrastructure.email.SmtpEmailProvider;
import com.myportfy.shared.domain.EmailException;
import com.myportfy.shared.infrastructure.config.AppProperties;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class EmailProviderSelectionTest {

    private BrevoEmailProvider brevo;
    private ResendEmailProvider resend;
    private SmtpEmailProvider smtp;

    @BeforeEach
    void setUp() {
        brevo = mock(BrevoEmailProvider.class);
        resend = mock(ResendEmailProvider.class);
        smtp = mock(SmtpEmailProvider.class);
        // Prioridades reais, como o Spring entregaria os beans.
        when(brevo.priority()).thenReturn(10);
        when(resend.priority()).thenReturn(20);
        when(smtp.priority()).thenReturn(30);
        when(smtp.isConfigured()).thenReturn(true);
    }

    private EmailService service(EmailProvider... providers) {
        return new EmailService(
                mock(EmailRepository.class),
                mock(UserService.class),
                mock(ConfirmationTokenService.class),
                List.of(providers),
                new AppProperties("https://dev-myportfy.netlify.app"),
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                io.micrometer.tracing.Tracer.NOOP);
    }

    private Email email() {
        return new Email("user@example.com", "Assunto", "<p>oi</p>");
    }

    @Test
    void usesBrevoFirstWhenBothConfigured() throws Exception {
        when(brevo.isConfigured()).thenReturn(true);
        when(resend.isConfigured()).thenReturn(true);

        // Lista fora de ordem de propósito: quem manda é a prioridade.
        service(smtp, resend, brevo).sendSystemEmail(email());

        verify(brevo).send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>"));
        verify(resend, never()).send(any());
        verify(smtp, never()).send(any());
    }

    @Test
    void brevoFailureBecomesEmailException() throws Exception {
        when(brevo.isConfigured()).thenReturn(true);
        doThrow(new RuntimeException("api down")).when(brevo).send(any());

        assertThrows(EmailException.class, () -> service(brevo, resend, smtp).sendSystemEmail(email()));
    }

    @Test
    void canDeliverTrueComBrevoESenderVerificado() {
        when(brevo.isConfigured()).thenReturn(true);
        when(brevo.canDeliverToAnyRecipient()).thenReturn(true);
        // Mesmo com Resend em domínio de teste, o Brevo manda na decisão.
        when(resend.isConfigured()).thenReturn(true);
        when(resend.canDeliverToAnyRecipient()).thenReturn(false);

        assertTrue(service(brevo, resend, smtp).canDeliverToAnyRecipient());
    }

    @Test
    void canDeliverFalseComBrevoERemetenteDeTeste() {
        when(brevo.isConfigured()).thenReturn(true);
        when(brevo.canDeliverToAnyRecipient()).thenReturn(false);

        assertFalse(service(brevo, resend, smtp).canDeliverToAnyRecipient());
    }

    @Test
    void usesResendWhenBrevoNotConfigured() throws Exception {
        when(brevo.isConfigured()).thenReturn(false);
        when(resend.isConfigured()).thenReturn(true);

        service(brevo, resend, smtp).sendSystemEmail(email());

        verify(resend).send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>"));
        verify(smtp, never()).send(any());
    }

    @Test
    void fallsBackToSmtpWithoutApiProviders() throws Exception {
        when(brevo.isConfigured()).thenReturn(false);
        when(resend.isConfigured()).thenReturn(false);

        service(brevo, resend, smtp).sendSystemEmail(email());

        verify(smtp).send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>"));
        verify(resend, never()).send(any());
    }

    @Test
    void resendFailureBecomesEmailException() throws Exception {
        when(resend.isConfigured()).thenReturn(true);
        doThrow(new RuntimeException("api down")).when(resend).send(any());

        assertThrows(EmailException.class, () -> service(brevo, resend, smtp).sendSystemEmail(email()));
    }

    @Test
    void canDeliverDependeDoProvedorSelecionado() {
        when(resend.isConfigured()).thenReturn(true);
        when(resend.canDeliverToAnyRecipient()).thenReturn(false);
        assertFalse(service(brevo, resend, smtp).canDeliverToAnyRecipient());

        when(resend.canDeliverToAnyRecipient()).thenReturn(true);
        assertTrue(service(brevo, resend, smtp).canDeliverToAnyRecipient());
    }

    @Test
    void canDeliverSemApiDependeDoSmtp() {
        when(brevo.isConfigured()).thenReturn(false);
        when(resend.isConfigured()).thenReturn(false);
        when(smtp.canDeliverToAnyRecipient()).thenReturn(false);
        assertFalse(service(brevo, resend, smtp).canDeliverToAnyRecipient());

        when(smtp.canDeliverToAnyRecipient()).thenReturn(true);
        assertTrue(service(brevo, resend, smtp).canDeliverToAnyRecipient());
    }

    @Test
    void semProvedorNaoEntregaENaoPromete() {
        EmailService service = service();

        assertFalse(service.canDeliverToAnyRecipient());
        assertThrows(EmailException.class, () -> service.sendSystemEmail(email()));
    }

    /**
     * Plug-and-play de verdade: um provedor que não existia quando o
     * EmailService foi escrito entra só pela lista (como o Spring
     * faria com um novo @Component), sem alterar o serviço.
     */
    @Test
    void provedorNovoEntraSemAlterarOServico() throws Exception {
        AtomicReference<EmailMessage> delivered = new AtomicReference<>();
        EmailProvider novoProvedor = new EmailProvider() {
            @Override
            public String name() {
                return "novo";
            }

            @Override
            public int priority() {
                return 5;
            }

            @Override
            public boolean isConfigured() {
                return true;
            }

            @Override
            public boolean canDeliverToAnyRecipient() {
                return true;
            }

            @Override
            public void send(EmailMessage message) {
                delivered.set(message);
            }
        };
        when(brevo.isConfigured()).thenReturn(true);

        EmailService service = service(brevo, novoProvedor, smtp);
        service.sendSystemEmail(email());

        assertEquals("user@example.com", delivered.get().to());
        assertTrue(service.canDeliverToAnyRecipient());
        verify(brevo, never()).send(any());
    }

    /**
     * Links de confirmacao/reativacao vao pelo dominio publico do
     * front (/api/... atras do proxy da Netlify), nunca pela URL
     * direta da origem no Render: expo-la convida acesso fora da
     * borda, onde o X-Forwarded-For do rate limit e forjavel.
     */
    @Test
    void linksDeConfirmacaoEReativacaoUsamDominioDoFront() throws Exception {
        when(smtp.isConfigured()).thenReturn(true);
        User user = mock(User.class);
        when(user.getEmail()).thenReturn("user@example.com");
        when(user.getUsername()).thenReturn("alguem");

        EmailService service = service(smtp);
        service.sendAccountConfirmation(user);
        service.sendEmailReactivateUser("user@example.com");

        ArgumentCaptor<EmailMessage> sent = ArgumentCaptor.forClass(EmailMessage.class);
        verify(smtp, org.mockito.Mockito.times(2)).send(sent.capture());
        String confirmHtml = sent.getAllValues().get(0).html();
        String reactivateHtml = sent.getAllValues().get(1).html();
        assertTrue(
                confirmHtml.contains("https://dev-myportfy.netlify.app/api/users/confirm-account?token="), confirmHtml);
        assertTrue(
                reactivateHtml.contains("https://dev-myportfy.netlify.app/api/users/reactivate-user?token="),
                reactivateHtml);
        assertFalse(confirmHtml.contains("onrender.com"));
        assertFalse(reactivateHtml.contains("onrender.com"));
    }
}
