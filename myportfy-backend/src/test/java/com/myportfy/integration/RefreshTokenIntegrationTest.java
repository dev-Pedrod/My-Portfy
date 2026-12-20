package com.myportfy.integration;

import com.myportfy.identity.application.JwtUtil;
import com.myportfy.identity.infrastructure.RefreshTokenRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RefreshTokenIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    private MvcResult refresh(Cookie refreshCookie) throws Exception {
        var request = post("/auth/refresh-token")
                .header("X-Requested-With", "XMLHttpRequest");
        if (refreshCookie != null) {
            request.cookie(refreshCookie);
        }
        return mockMvc.perform(request).andReturn();
    }

    @Test
    void loginEmiteRefreshHttpOnlyDeCaminhoRestritoEHashNoBanco() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        assertThat(login.refreshCookie()).isNotNull();
        assertThat(login.refreshCookie().isHttpOnly()).isTrue();
        assertThat(login.refreshCookie().getPath()).isEqualTo("/auth");
        // Banco guarda so o hash, nunca o valor do cookie.
        assertThat(refreshTokenRepository.findAll())
                .singleElement()
                .satisfies(token -> assertThat(token.getTokenHash())
                        .isNotEqualTo(login.refreshCookie().getValue())
                        .hasSize(64));
    }

    @Test
    void refreshRotacionaEEmiteAccessNovo() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(204);
        Cookie rotated = result.getResponse().getCookie(JwtUtil.REFRESH_COOKIE_NAME);
        Cookie access = result.getResponse().getCookie(JwtUtil.COOKIE_NAME);
        assertThat(rotated.getValue()).isNotEqualTo(login.refreshCookie().getValue());
        mockMvc.perform(get("/users").cookie(access)).andExpect(status().isOk());
    }

    @Test
    void reusoDeRefreshAntigoRevogaFamiliaInteira() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        Cookie rotated = refresh(login.refreshCookie()).getResponse()
                .getCookie(JwtUtil.REFRESH_COOKIE_NAME);

        // Passada a tolerancia de corrida entre abas, reusar o antigo e roubo.
        refreshTokenRepository.findAll().forEach(token -> {
            if (token.getReplacedAt() != null) {
                token.setReplacedAt(token.getReplacedAt().minusMinutes(1));
                refreshTokenRepository.saveAndFlush(token);
            }
        });

        MvcResult reuse = refresh(login.refreshCookie());
        assertThat(reuse.getResponse().getStatus()).isEqualTo(401);
        assertThat(reuse.getResponse().getContentAsString()).contains("SESSION_EXPIRED");
        // Nem o token vigente da familia funciona mais.
        assertThat(refresh(rotated).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void refreshSemCookieOuSemHeaderCsrfRetorna401() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        assertThat(refresh(null).getResponse().getStatus()).isEqualTo(401);
        mockMvc.perform(post("/auth/refresh-token").cookie(login.refreshCookie()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_EXPIRED"));
    }

    @Test
    void logoutRevogaRefresh() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(post("/auth/logout").cookie(login.refreshCookie()))
                .andExpect(status().isNoContent());

        assertThat(refresh(login.refreshCookie()).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void trocaDeSenhaRevogaTodasAsSessoes() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(put("/users/me/password").cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"currentPassword": "%s", "newPassword": "NovaSenha123",
                                 "confirmPassword": "NovaSenha123"}
                                """.formatted(PASSWORD)))
                .andExpect(status().isNoContent());

        assertThat(refresh(login.refreshCookie()).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void semSessaoRetorna401SessionExpiredENao403() throws Exception {
        mockMvc.perform(get("/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_EXPIRED"))
                .andExpect(jsonPath("$.message").value(
                        org.hamcrest.Matchers.containsString("sessão expirou")));
    }
}
