package com.myportfy.services;

import com.myportfy.services.email.ResendEmailClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class ResendEmailClientTest {

    @Test
    void notConfiguredWithoutApiKey() {
        ResendEmailClient client = new ResendEmailClient(
                RestClient.builder(), "", "onboarding@resend.dev", "https://api.resend.com");
        assertFalse(client.isConfigured());
    }

    @Test
    void sendsPayloadWithBearerAuth() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailClient client = new ResendEmailClient(
                builder, "re_test_key", "onboarding@resend.dev", "https://api.resend.com");
        assertTrue(client.isConfigured());

        server.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer re_test_key"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(content().json("""
                        {"from":"onboarding@resend.dev","to":["user@example.com"],
                         "subject":"Confirmação de conta","html":"<p>oi</p>",
                         "reply_to":"author@example.com"}"""))
                .andRespond(withSuccess("{\"id\":\"email-id\"}", MediaType.APPLICATION_JSON));

        client.send("user@example.com", "Confirmação de conta", "<p>oi</p>", "author@example.com");
        server.verify();
    }

    @Test
    void apiErrorPropagates() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ResendEmailClient client = new ResendEmailClient(
                builder, "re_bad_key", "onboarding@resend.dev", "https://api.resend.com");

        server.expect(requestTo("https://api.resend.com/emails"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"message\":\"Invalid API key\"}"));

        assertThrows(RestClientResponseException.class,
                () -> client.send("user@example.com", "Assunto", "<p>oi</p>", null));
        server.verify();
    }
}
