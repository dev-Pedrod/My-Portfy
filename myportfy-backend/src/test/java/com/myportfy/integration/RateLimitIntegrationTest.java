package com.myportfy.integration;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Rate limit geral com limites baixos (contexto próprio): cadastro e
 * leitura anônima por IP, escrita/conteúdo por conta. Cada teste usa
 * um IP de cliente distinto no X-Forwarded-For (cadeia cliente,
 * Netlify; o remoteAddr do MockMvc faz o papel do balanceador), para
 * os buckets não vazarem entre testes do mesmo contexto.
 */
// Banco H2 proprio: contexto novo com o mesmo banco em memoria dos
// demais testes derrubaria/recriaria o schema compartilhado (create-drop)
// e reusaria IDs, poluindo caches em memoria do contexto principal.
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:ratelimitdb;DB_CLOSE_DELAY=-1",
        "rate-limit.signup-per-ip-per-hour=3",
        "rate-limit.password-reset-per-ip-per-hour=3",
        "rate-limit.anon-read-per-ip-per-minute=5",
        "rate-limit.write-per-account-per-minute=3",
        "rate-limit.content-per-account-per-minute=2",
        "rate-limit.login-per-email-ip-per-minute=100",
        "rate-limit.login-per-ip-per-minute=100"
})
class RateLimitIntegrationTest extends IntegrationTestSupport {

    private static MockHttpServletRequestBuilder fromIp(
            MockHttpServletRequestBuilder builder, String clientIp) {
        return builder.header("X-Forwarded-For", clientIp + ", 198.51.100.2");
    }

    private void registerFromIp(String username, String email, String clientIp)
            throws Exception {
        String body = """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """.formatted(email, username, PASSWORD, PASSWORD);
        mockMvc.perform(fromIp(post("/users"), clientIp)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    @Test
    void cadastroTemTetoPorIpEVariarForwardedForNaoEscapa() throws Exception {
        String ip = "203.0.113.10";
        for (int i = 0; i < 3; i++) {
            registerFromIp("rl-signup-" + i, "rl-signup-" + i + "@example.com", ip);
        }
        String body = """
                {
                  "email": "rl-signup-4@example.com",
                  "fullName": "Maria Silva",
                  "username": "rl-signup-4",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """.formatted(PASSWORD, PASSWORD);
        // 4º cadastro do mesmo IP: 429 com Retry-After, antes do BCrypt.
        mockMvc.perform(fromIp(post("/users"), ip)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
        // Inventar o começo da cadeia não escapa: os proxies acrescentam
        // o IP real depois do trecho inventado.
        mockMvc.perform(post("/users")
                        .header("X-Forwarded-For",
                                "9.9.9.9, " + ip + ", 198.51.100.2")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void cadastroAutenticadoRespeitaTetoPorIp() throws Exception {
        String ip = "203.0.113.50";
        registerFromIp("rl-asignup-0", "rl-asignup-0@example.com", ip);
        confirmAccount("rl-asignup-0");
        Cookie cookie = login("rl-asignup-0").cookie();

        // JWT válido não troca o teto de cadastro (3/h por IP neste
        // contexto) pelo genérico de escrita autenticada.
        for (int i = 1; i < 3; i++) {
            String body = """
                    {
                      "email": "rl-asignup-%d@example.com",
                      "fullName": "Maria Silva",
                      "username": "rl-asignup-%d",
                      "password": {"password": "%s", "confirmPassword": "%s"},
                      "gender": "FEMALE"
                    }
                    """.formatted(i, i, PASSWORD, PASSWORD);
            mockMvc.perform(fromIp(post("/users"), ip).cookie(cookie)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isCreated());
        }
        String body = """
                {
                  "email": "rl-asignup-3@example.com",
                  "fullName": "Maria Silva",
                  "username": "rl-asignup-3",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """.formatted(PASSWORD, PASSWORD);
        mockMvc.perform(fromIp(post("/users"), ip).cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
    }

    @Test
    void resetSenhaRespeitaTetoPorIpComESemAutenticacao() throws Exception {
        registerFromIp("rl-reset", "rl-reset@example.com", "203.0.113.59");
        confirmAccount("rl-reset");
        Cookie cookie = login("rl-reset").cookie();
        String body = "{\"password\":\"NovaSenha123\","
                + "\"confirmPassword\":\"NovaSenha123\"}";

        // Token inválido toma 4xx do controller, mas o bucket de
        // reset é consumido no filtro, antes dele — com JWT também.
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(fromIp(put("/users/reset-password"),
                            "203.0.113.60").cookie(cookie)
                            .param("token", "invalido-" + i)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().is4xxClientError());
        }
        mockMvc.perform(fromIp(put("/users/reset-password"),
                        "203.0.113.60").cookie(cookie)
                        .param("token", "invalido-3")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));

        // Sem autenticação, mesmo teto por IP.
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(fromIp(put("/users/reset-password"),
                            "203.0.113.61")
                            .param("token", "invalido-" + i)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().is4xxClientError());
        }
        mockMvc.perform(fromIp(put("/users/reset-password"),
                        "203.0.113.61")
                        .param("token", "invalido-3")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    void leituraAnonimaTemTetoPorIp() throws Exception {
        String ip = "203.0.113.20";
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(fromIp(get("/posts"), ip))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(fromIp(get("/posts"), ip))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        // Outro IP continua lendo (CGNAT não derruba todo mundo).
        mockMvc.perform(fromIp(get("/posts"), "203.0.113.21"))
                .andExpect(status().isOk());
    }

    @Test
    void escritaAutenticadaTemTetoPorConta() throws Exception {
        registerFromIp("rl-write", "rl-write@example.com", "203.0.113.30");
        confirmAccount("rl-write");
        LoginResult login = login("rl-write");
        Cookie cookie = login.cookie();

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/notifications/read-all").cookie(cookie))
                    .andExpect(status().isNoContent());
        }
        mockMvc.perform(post("/notifications/read-all").cookie(cookie))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    void conteudoTemTetoMaisApertadoPorConta() throws Exception {
        registerFromIp("rl-content", "rl-content@example.com", "203.0.113.40");
        confirmAccount("rl-content");
        LoginResult login = login("rl-content");
        Cookie cookie = login.cookie();

        // Reação em post inexistente toma 404 do controller, mas o
        // bucket de conteúdo é consumido no filtro, antes dele.
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(put("/posts/999999/reactions/me").cookie(cookie)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"type\": \"LIKE\"}"))
                    .andExpect(status().isNotFound());
        }
        mockMvc.perform(put("/posts/999999/reactions/me").cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\": \"LIKE\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }
}
