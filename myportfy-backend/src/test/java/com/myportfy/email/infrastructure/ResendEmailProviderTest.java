package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertFalse;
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
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

class ResendEmailProviderTest {

    private Logger providerLogger;
    private ListAppender<ILoggingEvent> logAppender;

    @BeforeEach
    void captureProviderLogs() {
        providerLogger = (Logger) LoggerFactory.getLogger(ResendEmailProvider.class);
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
        ResendEmailProvider client = new ResendEmailProvider(
                RestClient.builder().build(),
                new ResendProperties("", "https://api.resend.com"),
                new EmailProperties("onboarding@resend.dev", 300));
        assertFalse(client.isConfigured());
    }

    @Test
    void sendsPayloadWithBearerAuth() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailProvider client = new ResendEmailProvider(
                builder.build(),
                new ResendProperties("re_test_key", "https://api.resend.com"),
                new EmailProperties("onboarding@resend.dev", 300));
        assertTrue(client.isConfigured());

        server.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer re_test_key"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(
                        content()
                                .json(
                                        """
                        {"from":"onboarding@resend.dev","to":["user@example.com"],
                         "subject":"Confirmação de conta","html":"<p>oi</p>",
                         "reply_to":"author@example.com"}"""))
                .andRespond(withSuccess("{\"id\":\"email-id\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage("author@example.com", "user@example.com", "Confirmação de conta", "<p>oi</p>"));
        server.verify();
    }

    /** #1219: o HTML sai acompanhado da versão em texto puro. */
    @Test
    void sendsTextAlongsideHtml() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailProvider client = new ResendEmailProvider(
                builder.build(),
                new ResendProperties("re_test_key", "https://api.resend.com"),
                new EmailProperties("onboarding@resend.dev", 300));

        server.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(content()
                        .json(
                                """
                        {"from":"onboarding@resend.dev","to":["user@example.com"],
                         "subject":"Confirmação de conta","html":"<p>oi</p>",
                         "text":"oi em texto puro"}""",
                                true))
                .andRespond(withSuccess("{\"id\":\"email-id\"}", MediaType.APPLICATION_JSON));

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
    void apiErrorPropagates() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailProvider client = new ResendEmailProvider(
                builder.build(),
                new ResendProperties("re_bad_key", "https://api.resend.com"),
                new EmailProperties("onboarding@resend.dev", 300));

        server.expect(requestTo("https://api.resend.com/emails"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"message\":\"Invalid API key\"}"));

        assertThrows(
                RestClientResponseException.class,
                () -> client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>")));
        server.verify();
    }

    /** #1118: o log de sucesso registra o destinatário mascarado. */
    @Test
    void sendLogsMaskedRecipientOnly() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailProvider client = new ResendEmailProvider(
                builder.build(),
                new ResendProperties("re_test_key", "https://api.resend.com"),
                new EmailProperties("onboarding@resend.dev", 300));

        server.expect(requestTo("https://api.resend.com/emails"))
                .andRespond(withSuccess("{\"id\":\"email-id\"}", MediaType.APPLICATION_JSON));

        client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>"));
        server.verify();
        assertRecipientMaskedInLogs();
    }

    /** #1118: o log de erro da API também registra o destinatário mascarado. */
    @Test
    void apiErrorLogsMaskedRecipientOnly() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailProvider client = new ResendEmailProvider(
                builder.build(),
                new ResendProperties("re_bad_key", "https://api.resend.com"),
                new EmailProperties("onboarding@resend.dev", 300));

        server.expect(requestTo("https://api.resend.com/emails"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"message\":\"Invalid API key\"}"));

        assertThrows(
                RestClientResponseException.class,
                () -> client.send(new EmailMessage(null, "user@example.com", "Assunto", "<p>oi</p>")));
        server.verify();
        assertRecipientMaskedInLogs();
    }
}
