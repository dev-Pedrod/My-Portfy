package com.myportfy.email.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.email.infrastructure.EmailMessage;
import com.myportfy.email.infrastructure.EmailProvider;
import com.myportfy.email.infrastructure.SmtpEmailProvider;
import com.myportfy.shared.domain.EmailException;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import io.micrometer.tracing.Tracer;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.mail.MailProperties;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Escada de failover de e-mail (#861): desce ao próximo provedor só em
 * recusa por cota/limite (quota, 429, 5xx, rede/transporte); 4xx de
 * validação propaga sem failover; orçamento é por provedor.
 */
class EmailDeliveryTest {

    private static final Clock CLOCK =
            Clock.fixed(Instant.parse("2026-12-20T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));

    private static RestClientResponseException httpError(int status, String body) {
        return new RestClientResponseException(
                "provider error", status, "status " + status, null, body.getBytes(StandardCharsets.UTF_8), null);
    }

    private EmailDelivery delivery(EmailBudget budget, EmailProvider... providers) {
        return new EmailDelivery(List.of(providers), new SimpleMeterRegistry(), budget, Tracer.NOOP);
    }

    private EmailBudget budget(Map<String, EmailBudget.Limits> limits) {
        return new EmailBudget(limits, CLOCK);
    }

    private boolean deliverEssential(EmailDelivery delivery) throws Exception {
        return delivery.deliver(null, "user@example.com", "Assunto", "<p>oi</p>", EmailBudget.Priority.ESSENTIAL);
    }

    private boolean deliverDigest(EmailDelivery delivery) throws Exception {
        return delivery.deliver(null, "user@example.com", "Digest", "<p>oi</p>", EmailBudget.Priority.NON_ESSENTIAL);
    }

    @Test
    void failoverEm429DesceParaOResend() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(httpError(429, "rate limited"));
        FakeProvider resend = new FakeProvider("resend", 20);
        FakeProvider smtp = new FakeProvider("smtp", 30);

        assertTrue(deliverEssential(delivery(budget(Map.of()), brevo, resend, smtp)));

        assertEquals(1, brevo.attempts);
        assertEquals(1, resend.attempts);
        assertEquals(1, resend.sent);
        assertEquals(0, smtp.attempts);
    }

    @Test
    void failoverEm5xxDesceParaOResend() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(httpError(503, "service unavailable"));
        FakeProvider resend = new FakeProvider("resend", 20);

        assertTrue(deliverEssential(delivery(budget(Map.of()), brevo, resend)));

        assertEquals(1, resend.sent);
    }

    @Test
    void failoverEmErroDeRedeDesceParaOResend() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(new ResourceAccessException("connection reset"));
        FakeProvider resend = new FakeProvider("resend", 20);

        assertTrue(deliverEssential(delivery(budget(Map.of()), brevo, resend)));

        assertEquals(1, resend.sent);
    }

    @Test
    void failoverEmCotaSinalizadaNoCorpoDo400() throws Exception {
        FakeProvider brevo =
                new FakeProvider("brevo", 10).failing(httpError(400, "Your daily quota has been exceeded"));
        FakeProvider resend = new FakeProvider("resend", 20);

        assertTrue(deliverEssential(delivery(budget(Map.of()), brevo, resend)));

        assertEquals(1, resend.sent);
    }

    @Test
    void semFailoverEm400DeValidacao() {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(httpError(400, "invalid email address"));
        FakeProvider resend = new FakeProvider("resend", 20);

        assertThrows(
                RestClientResponseException.class, () -> deliverEssential(delivery(budget(Map.of()), brevo, resend)));
        assertEquals(0, resend.attempts);
    }

    @Test
    void semFailoverEm422DeValidacao() {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(httpError(422, "validation_error"));
        FakeProvider resend = new FakeProvider("resend", 20);

        assertThrows(
                RestClientResponseException.class, () -> deliverEssential(delivery(budget(Map.of()), brevo, resend)));
        assertEquals(0, resend.attempts);
    }

    @Test
    void semFailoverEmErroGenericoDeConfiguracao() {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(new IllegalStateException("EMAIL_FROM inválido"));
        FakeProvider resend = new FakeProvider("resend", 20);

        assertThrows(IllegalStateException.class, () -> deliverEssential(delivery(budget(Map.of()), brevo, resend)));
        assertEquals(0, resend.attempts);
    }

    @Test
    void provedorSemOrcamentoEPuladoSemTentativa() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10);
        FakeProvider resend = new FakeProvider("resend", 20);
        EmailBudget budget = budget(Map.of("brevo", new EmailBudget.Limits(0, -1)));

        assertTrue(deliverEssential(delivery(budget, brevo, resend)));

        assertEquals(0, brevo.attempts);
        assertEquals(1, resend.sent);
    }

    /** #861: o Brevo esgotado (orçamento) não bloqueia o Resend. */
    @Test
    void orcamentoDoBrevoEsgotadoNaoBloqueiaOResend() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10);
        FakeProvider resend = new FakeProvider("resend", 20);
        EmailDelivery delivery = delivery(
                budget(Map.of(
                        "brevo", new EmailBudget.Limits(1, -1),
                        "resend", new EmailBudget.Limits(5, -1))),
                brevo,
                resend);

        assertTrue(deliverEssential(delivery));
        assertTrue(deliverEssential(delivery));

        assertEquals(1, brevo.sent);
        assertEquals(1, resend.sent);
    }

    /** #861: essencial usa a reserva de 20% em qualquer degrau da escada. */
    @Test
    void essencialUsaAReservaEmQualquerDegrau() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10);
        FakeProvider resend = new FakeProvider("resend", 20);
        EmailDelivery delivery = delivery(
                budget(Map.of(
                        "brevo", new EmailBudget.Limits(5, -1),
                        "resend", new EmailBudget.Limits(5, -1))),
                brevo,
                resend);

        // 4 digests esgotam o teto do digest no Brevo (80% de 5); o 5º
        // digest desce ao Resend pelo orçamento, não por falha.
        for (int i = 0; i < 4; i++) {
            assertTrue(deliverDigest(delivery));
        }
        assertTrue(deliverDigest(delivery));
        assertEquals(4, brevo.sent);
        assertEquals(1, resend.sent);

        // Esgota também o teto do digest no Resend: digest é adiado...
        for (int i = 0; i < 3; i++) {
            assertTrue(deliverDigest(delivery));
        }
        assertFalse(deliverDigest(delivery));

        // ...mas o essencial ainda sai, pela reserva do primeiro degrau.
        assertTrue(deliverEssential(delivery));
        assertEquals(5, brevo.sent);
    }

    @Test
    void envioConfirmadoNaoDuplica() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10);
        FakeProvider resend = new FakeProvider("resend", 20);
        FakeProvider smtp = new FakeProvider("smtp", 30);

        assertTrue(deliverEssential(delivery(budget(Map.of()), brevo, resend, smtp)));

        assertEquals(1, brevo.sent);
        assertEquals(0, resend.attempts);
        assertEquals(0, smtp.attempts);
    }

    @Test
    void todosRecusandoPorCotaPropagaAUltimaRecusa() {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(httpError(429, "rate limited"));
        FakeProvider resend = new FakeProvider("resend", 20).failing(httpError(503, "down"));
        FakeProvider smtp = new FakeProvider("smtp", 30).failing(new MailSendException("smtp blocked"));

        assertThrows(MailSendException.class, () -> deliverEssential(delivery(budget(Map.of()), brevo, resend, smtp)));
        assertEquals(1, brevo.attempts);
        assertEquals(1, resend.attempts);
        assertEquals(1, smtp.attempts);
    }

    @Test
    void essencialSemOrcamentoEmNenhumDegrauLancaEmailException() {
        EmailDelivery delivery = delivery(
                budget(Map.of(
                        "brevo", new EmailBudget.Limits(0, -1),
                        "resend", new EmailBudget.Limits(0, -1))),
                new FakeProvider("brevo", 10),
                new FakeProvider("resend", 20));

        assertThrows(EmailException.class, () -> deliverEssential(delivery));
    }

    @Test
    void digestSemOrcamentoEmNenhumDegrauRetornaFalse() throws Exception {
        EmailDelivery delivery =
                delivery(budget(Map.of("brevo", new EmailBudget.Limits(0, -1))), new FakeProvider("brevo", 10));

        assertFalse(deliverDigest(delivery));
    }

    /**
     * #901: com Brevo/Resend sem orçamento e o SMTP sem host, o SMTP
     * nem é tentado — o essencial lança a EmailException de limite e o
     * digest é adiado, em vez de os dois propagarem a MailException de
     * um SMTP inexistente.
     */
    @Test
    void smtpSemHostNaoETentadoQuandoAsApisEsgotam() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        SmtpEmailProvider smtp = smtpProvider(mailSender, null);
        EmailDelivery delivery = delivery(
                budget(Map.of(
                        "brevo", new EmailBudget.Limits(0, -1),
                        "resend", new EmailBudget.Limits(0, -1))),
                new FakeProvider("brevo", 10),
                new FakeProvider("resend", 20),
                smtp);

        assertThrows(EmailException.class, () -> deliverEssential(delivery));
        assertFalse(deliverDigest(delivery));
        verify(mailSender, never()).send(any(MimeMessage.class));
    }

    /** #901: com host configurado, o SMTP entra na escada e entrega. */
    @Test
    void smtpComHostFechaAEscadaQuandoAsApisEsgotam() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        SmtpEmailProvider smtp = smtpProvider(mailSender, "smtp.example.com");
        EmailDelivery delivery = delivery(
                budget(Map.of(
                        "brevo", new EmailBudget.Limits(0, -1),
                        "resend", new EmailBudget.Limits(0, -1))),
                new FakeProvider("brevo", 10),
                new FakeProvider("resend", 20),
                smtp);

        assertTrue(deliverEssential(delivery));
        verify(mailSender).send(mimeMessage);
    }

    private static SmtpEmailProvider smtpProvider(JavaMailSender mailSender, String host) {
        MailProperties properties = new MailProperties();
        properties.setHost(host);
        properties.setUsername("conta@example.com");
        return new SmtpEmailProvider(mailSender, properties);
    }

    /** #861: a reserva da tentativa recusada volta — o próximo e-mail tenta o Brevo de novo. */
    @Test
    void reservaDeTentativaRecusadaEDevolvida() throws Exception {
        FakeProvider brevo = new FakeProvider("brevo", 10).failing(httpError(429, "rate limited"));
        FakeProvider resend = new FakeProvider("resend", 20);
        EmailDelivery delivery = delivery(budget(Map.of("brevo", new EmailBudget.Limits(1, -1))), brevo, resend);

        assertTrue(deliverEssential(delivery));
        assertTrue(deliverEssential(delivery));

        // Se a reserva do 429 ficasse gasta, o 2º envio pularia o Brevo.
        assertEquals(2, brevo.attempts);
        assertEquals(2, resend.sent);
    }

    private static final class FakeProvider implements EmailProvider {
        private final String name;
        private final int priority;
        private Exception failure;
        private int attempts;
        private int sent;

        private FakeProvider(String name, int priority) {
            this.name = name;
            this.priority = priority;
        }

        private FakeProvider failing(Exception failure) {
            this.failure = failure;
            return this;
        }

        @Override
        public String name() {
            return name;
        }

        @Override
        public int priority() {
            return priority;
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
        public void send(EmailMessage message) throws Exception {
            attempts++;
            if (failure != null) {
                throw failure;
            }
            sent++;
        }
    }
}
