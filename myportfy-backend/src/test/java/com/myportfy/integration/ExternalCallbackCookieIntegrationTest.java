package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.email.application.EmailService;
import com.myportfy.media.application.ImageStorageService;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * O descarte do cookie oauth_pending no callback precisa valer num
 * servidor real (#504): o MockMvc aceita header depois do
 * sendRedirect, mas o Tomcat ignora header adicionado com a resposta
 * já comitada. Este teste sobe o servidor de verdade e confere o
 * Set-Cookie de expiração na resposta 302 do callback.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ExternalCallbackCookieIntegrationTest {

    @LocalServerPort
    private int port;

    @MockitoBean
    private EmailService emailService;

    @MockitoBean
    private ImageStorageService imageStorageService;

    @Autowired
    private JdbcTemplate jdbc;

    /**
     * Sem transação de teste (o servidor atende noutra thread), a
     * conta criada pelo fluxo fica no banco compartilhado: limpa
     * para não vazar para os demais testes de integração.
     */
    @AfterEach
    void cleanup() {
        jdbc.update("delete from refresh_token where user_id in"
                + " (select id from _user where email = 'real.server@example.com')");
        jdbc.update("delete from external_identity where user_id in"
                + " (select id from _user where email = 'real.server@example.com')");
        jdbc.update("delete from _user_roles where _user_id in"
                + " (select id from _user where email = 'real.server@example.com')");
        jdbc.update("delete from _user where email = 'real.server@example.com'");
    }

    private final HttpClient http = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .proxy(java.net.ProxySelector.of(null))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    @Test
    void callbackExpiraCookiePendenteNaResposta302() throws Exception {
        String base = "http://127.0.0.1:" + port;

        HttpResponse<String> start = http.send(
                HttpRequest.newBuilder(URI.create(base + "/auth/oauth/fake/authorize"))
                        .GET()
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(start.statusCode()).isEqualTo(302);
        String pendingCookie = start.headers().allValues("Set-Cookie").stream()
                .filter(header -> header.startsWith("oauth_pending="))
                .map(header -> header.substring(0, header.indexOf(';')))
                .findFirst()
                .orElseThrow(() -> new AssertionError("authorize não emitiu oauth_pending"));
        String providerLocation = start.headers().firstValue("Location").orElseThrow();

        HttpResponse<String> issued = http.send(
                HttpRequest.newBuilder(URI.create(absolute(base, providerLocation)
                                + "&email=real.server@example.com&name=Real%20Server"
                                + "&sub=fake-real-server&verified=true"))
                        .GET()
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(issued.statusCode()).isEqualTo(302);
        String callbackLocation = issued.headers().firstValue("Location").orElseThrow();

        HttpResponse<String> callback = http.send(
                HttpRequest.newBuilder(URI.create(absolute(base, callbackLocation)))
                        .header("Cookie", pendingCookie)
                        .GET()
                        .build(),
                HttpResponse.BodyHandlers.ofString());

        assertThat(callback.statusCode()).isEqualTo(302);
        List<String> setCookies = callback.headers().allValues("Set-Cookie");
        assertThat(setCookies).anySatisfy(header -> {
            assertThat(header).startsWith("oauth_pending=;");
            assertThat(header).contains("Max-Age=0");
        });
    }

    private static String absolute(String base, String location) {
        URI uri = URI.create(location);
        String pathAndQuery = uri.getRawPath() + (uri.getRawQuery() != null ? "?" + uri.getRawQuery() : "");
        return base + pathAndQuery;
    }
}
