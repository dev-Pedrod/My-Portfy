package com.myportfy.email.application;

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

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.email.infrastructure.BrevoEmailProvider;
import com.myportfy.email.infrastructure.EmailMessage;
import com.myportfy.email.infrastructure.EmailProvider;
import com.myportfy.email.infrastructure.ResendEmailProvider;
import com.myportfy.email.infrastructure.SmtpEmailProvider;
import com.myportfy.platform.infrastructure.config.AppProperties;
import com.myportfy.shared.domain.EmailException;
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
                mock(UserService.class),
                mock(ConfirmationTokenService.class),
                List.of(providers),
                new AppProperties("https://dev-myportfy.netlify.app"),
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                io.micrometer.tracing.Tracer.NOOP);
    }

    private void sendSystemEmail(EmailService service) {
        service.sendSystemEmail("user@example.com", "Assunto", "<p>oi</p>");
    }

    @Test
    void usesBrevoFirstWhenBothConfigured() throws Exception {
        when(brevo.isConfigured()).thenReturn(true);
        when(resend.isConfigured()).thenReturn(true);

        // Lista fora de ordem de propósito: quem manda é a prioridade.
        sendSystemEmail(service(smtp, resend, brevo));

        verify(brevo)
                .send(new EmailMessage(
                        null, "user@example.com", "Assunto", "<p>oi</p>", "oi", null, java.util.Map.of()));
        verify(resend, never()).send(any());
        verify(smtp, never()).send(any());
    }

    @Test
    void brevoFailureBecomesEmailException() throws Exception {
        when(brevo.isConfigured()).thenReturn(true);
        doThrow(new RuntimeException("api down")).when(brevo).send(any());

        assertThrows(EmailException.class, () -> sendSystemEmail(service(brevo, resend, smtp)));
    }

    /** #861: recusa do Brevo por cota/limite (429) desce a escada ao Resend. */
    @Test
    void brevoQuotaFallsOverToResend() throws Exception {
        when(brevo.isConfigured()).thenReturn(true);
        when(resend.isConfigured()).thenReturn(true);
        doThrow(new org.springframework.web.client.RestClientResponseException(
                        "rate limited",
                        429,
                        "Too Many Requests",
                        null,
                        "rate limited".getBytes(java.nio.charset.StandardCharsets.UTF_8),
                        null))
                .when(brevo)
                .send(any());

        sendSystemEmail(service(brevo, resend, smtp));

        verify(resend)
                .send(new EmailMessage(
                        null, "user@example.com", "Assunto", "<p>oi</p>", "oi", null, java.util.Map.of()));
        verify(smtp, never()).send(any());
    }

    /** #861: 4xx de validação do Brevo NÃO desce a escada — propaga como falha. */
    @Test
    void brevoValidationErrorDoesNotFallOver() throws Exception {
        when(brevo.isConfigured()).thenReturn(true);
        when(resend.isConfigured()).thenReturn(true);
        doThrow(new org.springframework.web.client.RestClientResponseException(
                        "invalid email",
                        400,
                        "Bad Request",
                        null,
                        "invalid email address".getBytes(java.nio.charset.StandardCharsets.UTF_8),
                        null))
                .when(brevo)
                .send(any());

        assertThrows(EmailException.class, () -> sendSystemEmail(service(brevo, resend, smtp)));
        verify(resend, never()).send(any());
        verify(smtp, never()).send(any());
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

        sendSystemEmail(service(brevo, resend, smtp));

        verify(resend)
                .send(new EmailMessage(
                        null, "user@example.com", "Assunto", "<p>oi</p>", "oi", null, java.util.Map.of()));
        verify(smtp, never()).send(any());
    }

    @Test
    void fallsBackToSmtpWithoutApiProviders() throws Exception {
        when(brevo.isConfigured()).thenReturn(false);
        when(resend.isConfigured()).thenReturn(false);

        sendSystemEmail(service(brevo, resend, smtp));

        verify(smtp)
                .send(new EmailMessage(
                        null, "user@example.com", "Assunto", "<p>oi</p>", "oi", null, java.util.Map.of()));
        verify(resend, never()).send(any());
    }

    @Test
    void resendFailureBecomesEmailException() throws Exception {
        when(resend.isConfigured()).thenReturn(true);
        doThrow(new RuntimeException("api down")).when(resend).send(any());

        assertThrows(EmailException.class, () -> sendSystemEmail(service(brevo, resend, smtp)));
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
        assertThrows(EmailException.class, () -> service.sendSystemEmail("user@example.com", "Assunto", "<p>oi</p>"));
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
        service.sendSystemEmail("user@example.com", "Assunto", "<p>oi</p>");

        assertEquals("user@example.com", delivered.get().to());
        assertTrue(service.canDeliverToAnyRecipient());
        verify(brevo, never()).send(any());
    }

    /**
     * O link de confirmação vai para a página do front
     * (/confirmar-email/{token}, #1057), que chama o endpoint da
     * API por baixo — nunca para a URL direta da origem no Render
     * nem para a resposta crua da API: a página é a experiência
     * amigável (carregando/sucesso/erro) no padrão das demais.
     */
    @Test
    void linksDeConfirmacaoUsamDominioDoFront() throws Exception {
        when(smtp.isConfigured()).thenReturn(true);
        User user = mock(User.class);
        when(user.getEmail()).thenReturn("user@example.com");
        when(user.getUsername()).thenReturn("alguem");

        EmailService service = service(smtp);
        service.sendAccountConfirmation(user);

        ArgumentCaptor<EmailMessage> sent = ArgumentCaptor.forClass(EmailMessage.class);
        verify(smtp, org.mockito.Mockito.times(1)).send(sent.capture());
        String confirmHtml = sent.getAllValues().get(0).html();
        // O link aponta para a página do front (#1057), que chama o
        // endpoint da API por baixo — não mais para a API crua.
        assertTrue(confirmHtml.contains("https://dev-myportfy.netlify.app/confirmar-email/"), confirmHtml);
        assertFalse(confirmHtml.contains("onrender.com"));
    }
}
