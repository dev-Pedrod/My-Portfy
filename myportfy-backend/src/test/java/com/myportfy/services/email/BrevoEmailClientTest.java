package com.myportfy.services.email;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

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

class BrevoEmailClientTest {

    @Test
    void notConfiguredWithoutApiKey() {
        BrevoEmailClient client = new BrevoEmailClient(
                RestClient.builder(), "", "My-Portfy <sender@example.com>", "https://api.brevo.com");
        assertFalse(client.isConfigured());
    }

    @Test
    void sendsPayloadWithApiKeyHeader() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailClient client = new BrevoEmailClient(
                builder, "xkeysib-test", "My-Portfy <sender@example.com>", "https://api.brevo.com");
        assertTrue(client.isConfigured());
        assertTrue(client.hasDeliverableSender());

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("api-key", "xkeysib-test"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(content().json("""
                        {"sender":{"name":"My-Portfy","email":"sender@example.com"},
                         "to":[{"email":"user@example.com"}],
                         "subject":"Confirmação de conta","htmlContent":"<p>oi</p>",
                         "replyTo":{"email":"author@example.com"}}"""))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send("user@example.com", "Confirmação de conta", "<p>oi</p>", "author@example.com");
        server.verify();
    }

    @Test
    void omitsReplyToWhenAbsentAndUsesDefaultSenderName() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailClient client = new BrevoEmailClient(
                builder, "xkeysib-test", "sender@example.com", "https://api.brevo.com");

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(content().json("""
                        {"sender":{"name":"My-Portfy","email":"sender@example.com"},
                         "to":[{"email":"user@example.com"}],
                         "subject":"Assunto","htmlContent":"<p>oi</p>"}""", true))
                .andRespond(withSuccess("{\"messageId\":\"<id>\"}", MediaType.APPLICATION_JSON));

        client.send("user@example.com", "Assunto", "<p>oi</p>", null);
        server.verify();
    }

    @Test
    void apiErrorPropagates() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailClient client = new BrevoEmailClient(
                builder, "xkeysib-bad", "sender@example.com", "https://api.brevo.com");

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"code\":\"unauthorized\",\"message\":\"Key not found\"}"));

        assertThrows(RestClientResponseException.class,
                () -> client.send("user@example.com", "Assunto", "<p>oi</p>", null));
        server.verify();
    }

    @Test
    void testDomainSenderIsNotDeliverable() {
        BrevoEmailClient client = new BrevoEmailClient(
                RestClient.builder(), "xkeysib-test", "onboarding@resend.dev", "https://api.brevo.com");
        assertTrue(client.isConfigured());
        assertFalse(client.hasDeliverableSender());
    }

    @Test
    void invalidSenderIsNotDeliverableAndSendFailsFast() {
        BrevoEmailClient client = new BrevoEmailClient(
                RestClient.builder(), "xkeysib-test", "não é email", "https://api.brevo.com");
        assertFalse(client.hasDeliverableSender());
        assertThrows(IllegalStateException.class,
                () -> client.send("user@example.com", "Assunto", "<p>oi</p>", null));
    }

    @Test
    void parsesSenderFormats() {
        assertEquals("João Pedro",
                BrevoEmailClient.parseSender("João Pedro <joao@example.com>").name());
        assertEquals("joao@example.com",
                BrevoEmailClient.parseSender("João Pedro <joao@example.com>").email());
        assertEquals("My-Portfy",
                BrevoEmailClient.parseSender("joao@example.com").name());
        assertEquals("joao@example.com",
                BrevoEmailClient.parseSender("  joao@example.com  ").email());
        assertEquals("My-Portfy",
                BrevoEmailClient.parseSender("<joao@example.com>").name());
        assertEquals("Nome",
                BrevoEmailClient.parseSender("\"Nome\" <joao@example.com>").name());
        assertNull(BrevoEmailClient.parseSender(""));
        assertNull(BrevoEmailClient.parseSender(null));
        assertNull(BrevoEmailClient.parseSender("sem-arroba"));
        assertNull(BrevoEmailClient.parseSender("Nome <invalido>"));
    }
}
