package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

class BrevoEmailProviderTest {

    private Logger providerLogger;
    private ListAppender<ILoggingEvent> logAppender;

    @BeforeEach
    void captureProviderLogs() {
        providerLogger = (Logger) LoggerFactory.getLogger(BrevoEmailProvider.class);
        logAppender = new ListAppender<>();
        logAppender.start();
        providerLogger.addAppender(logAppender);
    }

    @AfterEach
    void releaseProviderLogs() {
        providerLogger.detachAppender(logAppender);
        logAppender.stop();
    }

    /** #1118: nenhum log do envio pode conter o endereço completo. */
    private void assertRecipientMaskedInLogs() {
        assertTrue(logAppender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .anyMatch(message -> message.contains("us***@example.com")));
        assertTrue(logAppender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .noneMatch(message -> message.contains("user@example.com")));
    }

    @Test
    void notConfiguredWithoutApiKey() {
        BrevoEmailProvider client = new BrevoEmailProvider(
                RestClient.builder().build(),
                new BrevoProperties("", "https://api.brevo.com"),
                new EmailProperties("My-Portfy <sender@example.com>", 300));
        assertFalse(client.isConfigured());
    }

    @Test
    void sendsPayloadWithApiKeyHeader() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com"),
                new EmailProperties("My-Portfy <sender@example.com>", 300));
        assertTrue(client.isConfigured());
        assertTrue(client.canDeliverToAnyRecipient());

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("api-key", "xkeysib-test"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(
                        content()
                                .json(
                                        """
                        {"sender":{"name":"My-Portfy","email":"sender@example.com"},
                         "to":[{"email":"user@example.com"}],
                         "subject":"Confirmação de conta","htmlContent":"<p>oi</p>",
                         "replyTo":{"email":"author@example.com"}}"""))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage("author@example.com", "user@example.com", "Confirmação de conta", "<p>oi</p>"));
        server.verify();
    }

    /** #1219: o HTML sai acompanhado da versão em texto puro. */
    @Test
    void sendsTextContentAlongsideHtml() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com"),
                new EmailProperties("My-Portfy <sender@example.com>", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(content()
                        .json(
                                """
                        {"sender":{"name":"My-Portfy","email":"sender@example.com"},
                         "to":[{"email":"user@example.com"}],
                         "subject":"Confirmação de conta","htmlContent":"<p>oi</p>",
                         "textContent":"oi em texto puro"}""",
                                true))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage(
                null,
                "user@example.com",
                "Confirmação de conta",
                "<p>oi</p>",
                "oi em texto puro",
                null,
                java.util.Map.of()));
        server.verify();
    }

    @Test
    void omitsReplyToWhenAbsentAndUsesDefaultSenderName() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com"),
                new EmailProperties("sender@example.com", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(content()
                        .json(
                                """
                        {"sender":{"name":"My-Portfy","email":"sender@example.com"},
                         "to":[{"email":"user@example.com"}],
                         "subject":"Assunto","htmlContent":"<p>oi</p>"}""",
                                true))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>"));
        server.verify();
    }

    @Test
    void sendsTemplateIdAndParamsWhenConfigured() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com", 42L),
                new EmailProperties("sender@example.com", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(content()
                        .json(
                                """
                        {"sender":{"name":"My-Portfy","email":"sender@example.com"},
                         "to":[{"email":"user@example.com"}],
                         "subject":"Suas notificações no My-Portfy",
                         "templateId":42,
                         "params":{"recipientName":"João","notificationCount":1,
                                   "notificationsUrl":"https://example.com/feed?notifications=1"}}""",
                                true))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage(
                null,
                "user@example.com",
                "Suas notificações no My-Portfy",
                "<p>fallback</p>",
                42L,
                java.util.Map.of(
                        "recipientName",
                        "João",
                        "notificationCount",
                        1,
                        "notificationsUrl",
                        "https://example.com/feed?notifications=1")));
        server.verify();
    }

    @Test
    void rejectedTemplateFallsBackToCodeHtml() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com", 999L),
                new EmailProperties("sender@example.com", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(content().json("{\"templateId\":999}", false))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"code\":\"invalid_parameter\",\"message\":\"Template not found\"}"));
        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(content()
                        .json(
                                """
                        {"to":[{"email":"user@example.com"}],
                         "subject":"Suas notificações no My-Portfy",
                         "htmlContent":"<p>fallback</p>"}""",
                                false))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage(
                null,
                "user@example.com",
                "Suas notificações no My-Portfy",
                "<p>fallback</p>",
                999L,
                java.util.Map.of("recipientName", "João")));
        server.verify();
    }

    @Test
    void apiErrorPropagates() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-bad", "https://api.brevo.com"),
                new EmailProperties("sender@example.com", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"code\":\"unauthorized\",\"message\":\"Key not found\"}"));

        assertThrows(
                RestClientResponseException.class,
                () -> client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>")));
        server.verify();
    }

    @Test
    void testDomainSenderIsNotDeliverable() {
        BrevoEmailProvider client = new BrevoEmailProvider(
                RestClient.builder().build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com"),
                new EmailProperties("onboarding@resend.dev", 300));
        assertTrue(client.isConfigured());
        assertFalse(client.canDeliverToAnyRecipient());
    }

    @Test
    void invalidSenderIsNotDeliverableAndSendFailsFast() {
        BrevoEmailProvider client = new BrevoEmailProvider(
                RestClient.builder().build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com"),
                new EmailProperties("não é email", 300));
        assertFalse(client.canDeliverToAnyRecipient());
        assertThrows(
                IllegalStateException.class,
                () -> client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>")));
    }

    /** #1118: o log de sucesso registra o destinatário mascarado. */
    @Test
    void successfulSendLogsMaskedRecipientOnly() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-test", "https://api.brevo.com"),
                new EmailProperties("sender@example.com", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>"));
        server.verify();
        assertRecipientMaskedInLogs();
    }

    /** #1118: o log de erro da API também registra o destinatário mascarado. */
    @Test
    void apiErrorLogsMaskedRecipientOnly() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailProvider client = new BrevoEmailProvider(
                builder.build(),
                new BrevoProperties("xkeysib-bad", "https://api.brevo.com"),
                new EmailProperties("sender@example.com", 300));

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"code\":\"unauthorized\",\"message\":\"Key not found\"}"));

        assertThrows(
                RestClientResponseException.class,
                () -> client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>")));
        server.verify();
        assertRecipientMaskedInLogs();
    }

    @Test
    void parsesSenderFormats() {
        assertEquals(
                "João Pedro",
                EmailSenderAddress.parse("João Pedro <joao@example.com>").name());
        assertEquals(
                "joao@example.com",
                EmailSenderAddress.parse("João Pedro <joao@example.com>").email());
        assertEquals("My-Portfy", EmailSenderAddress.parse("joao@example.com").name());
        assertEquals(
                "joao@example.com",
                EmailSenderAddress.parse("  joao@example.com  ").email());
        assertEquals("My-Portfy", EmailSenderAddress.parse("<joao@example.com>").name());
        assertEquals(
                "Nome", EmailSenderAddress.parse("\"Nome\" <joao@example.com>").name());
        assertNull(EmailSenderAddress.parse(""));
        assertNull(EmailSenderAddress.parse(null));
        assertNull(EmailSenderAddress.parse("sem-arroba"));
        assertNull(EmailSenderAddress.parse("Nome <invalido>"));
    }
}
