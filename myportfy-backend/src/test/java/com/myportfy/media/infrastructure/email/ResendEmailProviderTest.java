package com.myportfy.media.infrastructure.email;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.myportfy.media.infrastructure.EmailProperties;
import com.myportfy.media.infrastructure.ResendProperties;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

class ResendEmailProviderTest {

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
}
