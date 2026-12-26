package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.domain.RefreshToken;
import com.myportfy.authentication.infrastructure.RefreshTokenRepository;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

class RefreshTokenIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private RefreshTokenService refreshTokenService;

    private MvcResult refresh(Cookie refreshCookie) throws Exception {
        var request = post("/auth/refresh-token").header("X-Requested-With", "XMLHttpRequest");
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
        // Banco guarda so o hash, nunca o valor do cookie. Filtra pelo
        // usuario deste teste: testes que commitam (AFTER_COMMIT) dividem
        // o mesmo banco e deixam os proprios tokens para tras.
        assertThat(refreshTokenRepository.findAll())
                .filteredOn(token -> token.getUser().getUsername().equals("maria"))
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
        Cookie rotated = result.getResponse().getCookie(JwtTokenService.REFRESH_COOKIE_NAME);
        Cookie access = result.getResponse().getCookie(JwtTokenService.COOKIE_NAME);
        assertThat(rotated.getValue()).isNotEqualTo(login.refreshCookie().getValue());
        mockMvc.perform(get("/users/me").cookie(access)).andExpect(status().isOk());
    }

    @Test
    void reusoDeRefreshAntigoRevogaFamiliaInteira() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        Cookie rotated = refresh(login.refreshCookie()).getResponse().getCookie(JwtTokenService.REFRESH_COOKIE_NAME);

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

        mockMvc.perform(post("/auth/logout").cookie(login.refreshCookie())).andExpect(status().isNoContent());

        assertThat(refresh(login.refreshCookie()).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void trocaDeSenhaRevogaTodasAsSessoes() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(put("/users/me/password")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(
                                """
                                {"currentPassword": "%s", "newPassword": "NovaSenha@123",
                                 "confirmPassword": "NovaSenha@123"}
                                """
                                        .formatted(PASSWORD)))
                .andExpect(status().isNoContent());

        assertThat(refresh(login.refreshCookie()).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void semSessaoRetorna401SessionExpiredENao403() throws Exception {
        mockMvc.perform(get("/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_EXPIRED"))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("sessão expirou")));
    }

    @Test
    void limpezaApagaMortosAlemDaRetencaoEMantemAtivoESubstituidoRecente() throws Exception {
        registerConfirmAndLogin("maria", "maria@example.com");
        User user = userRepository.findByUsernameIgnoreCase("maria");
        LocalDateTime now = LocalDateTime.now();
        // Mortos alem da retencao de 7 dias: expirado, substituido e revogado antigos.
        RefreshToken expired = token(user, now.minusDays(40), now.minusDays(10), now.minusDays(10));
        RefreshToken replacedOld = token(user, now.minusDays(20), now.plusDays(10), now.plusDays(10));
        replacedOld.setReplacedAt(now.minusDays(8));
        RefreshToken revokedOld = token(user, now.minusDays(20), now.plusDays(10), now.plusDays(10));
        revokedOld.setRevokedAt(now.minusDays(8));
        // Vivos: ativo e substituido recente (janela de deteccao de reuso).
        RefreshToken active = token(user, now, now.plusDays(30), now.plusDays(90));
        RefreshToken replacedRecent = token(user, now.minusDays(1), now.plusDays(29), now.plusDays(90));
        replacedRecent.setReplacedAt(now.minusHours(1));
        refreshTokenRepository.saveAllAndFlush(
                java.util.List.of(expired, replacedOld, revokedOld, active, replacedRecent));

        int removed = refreshTokenService.cleanUpDeadTokens(now);

        assertThat(removed).isEqualTo(3);
        assertThat(refreshTokenRepository.findById(active.getId())).isPresent();
        assertThat(refreshTokenRepository.findById(replacedRecent.getId())).isPresent();
        assertThat(refreshTokenRepository.findById(expired.getId())).isEmpty();
        assertThat(refreshTokenRepository.findById(replacedOld.getId())).isEmpty();
        assertThat(refreshTokenRepository.findById(revokedOld.getId())).isEmpty();
    }

    private RefreshToken token(
            User user, LocalDateTime createdAt, LocalDateTime expiresAt, LocalDateTime familyExpiresAt) {
        return new RefreshToken(
                user,
                UUID.randomUUID().toString(),
                RefreshTokenService.class.getSimpleName()
                        + UUID.randomUUID().toString().replace("-", ""),
                "test",
                createdAt,
                expiresAt,
                familyExpiresAt);
    }
}
