package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.RefreshRefusalReason;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.domain.RefreshToken;
import com.myportfy.authentication.infrastructure.RefreshTokenRepository;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.HexFormat;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressao da #859: toda recusa do refresh registra o motivo em log
 * estruturado (enum {@link RefreshRefusalReason}), distinguivel caso a
 * caso, sem valor de token nem hash no log — e a resposta continua o
 * 401 generico SESSION_EXPIRED para todos eles.
 */
class RefreshRefusalReasonIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    private Logger refreshLogger;
    private ListAppender<ILoggingEvent> logAppender;

    @BeforeEach
    void captureRefreshLogs() {
        refreshLogger = (Logger) LoggerFactory.getLogger(RefreshTokenService.class);
        logAppender = new ListAppender<>();
        logAppender.start();
        refreshLogger.addAppender(logAppender);
    }

    @AfterEach
    void releaseRefreshLogs() {
        refreshLogger.detachAppender(logAppender);
        logAppender.stop();
    }

    private MvcResult refresh(Cookie refreshCookie) throws Exception {
        var request = post("/auth/refresh-token").header("X-Requested-With", "XMLHttpRequest");
        if (refreshCookie != null) {
            request.cookie(refreshCookie);
        }
        return mockMvc.perform(request).andReturn();
    }

    private void assertRefusedWith(RefreshRefusalReason reason) {
        assertThat(logAppender.list)
                .extracting(ILoggingEvent::getFormattedMessage)
                .anyMatch(message -> message.contains("reason=" + reason.name()));
    }

    private RefreshToken liveTokenOf(String username) {
        return refreshTokenRepository.findAll().stream()
                .filter(token -> token.getUser().getUsername().equals(username))
                .filter(token -> token.getReplacedAt() == null && token.getRevokedAt() == null)
                .findFirst()
                .orElseThrow();
    }

    @Test
    void refreshSemCookieRegistraMotivoCookieMissing() throws Exception {
        MvcResult result = refresh(null);

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertThat(result.getResponse().getContentAsString()).contains("SESSION_EXPIRED");
        assertRefusedWith(RefreshRefusalReason.COOKIE_MISSING);
    }

    @Test
    void refreshComTokenDesconhecidoRegistraMotivoTokenUnknownSemVazarTokenNemHash() throws Exception {
        String rawToken = "valor-desconhecido-859";
        MvcResult result = refresh(new Cookie(JwtTokenService.REFRESH_COOKIE_NAME, rawToken));

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertRefusedWith(RefreshRefusalReason.TOKEN_UNKNOWN);
        String hash = HexFormat.of()
                .formatHex(MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8)));
        assertThat(logAppender.list)
                .extracting(ILoggingEvent::getFormattedMessage)
                .noneMatch(message -> message.contains(rawToken) || message.contains(hash));
    }

    @Test
    void refreshAposLogoutRegistraMotivoTokenRevoked() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        mockMvc.perform(post("/auth/logout").cookie(login.refreshCookie())).andReturn();

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertRefusedWith(RefreshRefusalReason.TOKEN_REVOKED);
    }

    @Test
    void reusoForaDaJanelaRegistraMotivoTokenReusedERevogaFamilia() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        Cookie rotated = refresh(login.refreshCookie()).getResponse().getCookie(JwtTokenService.REFRESH_COOKIE_NAME);

        // Passada a tolerancia de corrida entre superficies, reusar o
        // token substituido e reuso: registra o motivo e revoga a familia.
        refreshTokenRepository.findAll().stream()
                .filter(token -> token.getUser().getUsername().equals("maria"))
                .filter(token -> token.getReplacedAt() != null)
                .forEach(token -> {
                    token.setReplacedAt(token.getReplacedAt().minusMinutes(1));
                    refreshTokenRepository.saveAndFlush(token);
                });
        logAppender.list.clear();

        MvcResult reuse = refresh(login.refreshCookie());
        assertThat(reuse.getResponse().getStatus()).isEqualTo(401);
        assertRefusedWith(RefreshRefusalReason.TOKEN_REUSED);
        // Nem o token vigente da familia funciona mais.
        assertThat(refresh(rotated).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void tokenExpiradoRegistraMotivoTokenExpired() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        RefreshToken live = liveTokenOf("maria");
        live.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        refreshTokenRepository.saveAndFlush(live);

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertRefusedWith(RefreshRefusalReason.TOKEN_EXPIRED);
    }

    @Test
    void familiaExpiradaRegistraMotivoFamilyExpired() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        RefreshToken live = liveTokenOf("maria");
        // Fim natural da familia pelo caminho real (#960): o create()
        // trunca o expiresAt no teto da familia, entao os dois prazos
        // caem juntos — sem isso o motivo registrado era TOKEN_EXPIRED
        // e o FAMILY_EXPIRED nunca aparecia no log.
        LocalDateTime familyEnd = LocalDateTime.now().minusMinutes(1);
        live.setFamilyExpiresAt(familyEnd);
        live.setExpiresAt(familyEnd);
        refreshTokenRepository.saveAndFlush(live);

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertRefusedWith(RefreshRefusalReason.FAMILY_EXPIRED);
    }

    @Test
    void contaDesativadaRegistraMotivoAccountDisabled() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        User user = userRepository.findByUsernameIgnoreCase("maria");
        user.setDisabledAt(LocalDateTime.now());
        userRepository.saveAndFlush(user);
        entityManager.flush();
        entityManager.clear();

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertRefusedWith(RefreshRefusalReason.ACCOUNT_DISABLED);
    }

    @Test
    void tokenSubstituidoDentroDaJanelaEmiteIrmaoSemRegistrarRecusa() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        assertThat(refresh(login.refreshCookie()).getResponse().getStatus()).isEqualTo(204);
        logAppender.list.clear();

        // Superficie concorrente com o cookie recem-substituido, ainda
        // dentro da janela de tolerancia: rotaciona um irmao, sem recusa
        // e sem enfraquecer a deteccao de reuso fora da janela.
        MvcResult sibling = refresh(login.refreshCookie());

        assertThat(sibling.getResponse().getStatus()).isEqualTo(204);
        assertThat(logAppender.list)
                .extracting(ILoggingEvent::getFormattedMessage)
                .noneMatch(message -> message.contains("Refresh refused"));
    }
}
