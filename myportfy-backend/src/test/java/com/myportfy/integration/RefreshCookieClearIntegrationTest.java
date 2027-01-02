package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.RefreshToken;
import com.myportfy.authentication.infrastructure.RefreshTokenRepository;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressao da #910: a resposta de recusa do refresh limpava os cookies
 * em TODOS os motivos, e a limpeza apagava tambem um cookie mais novo
 * que outra superficie ja tinha gravado no navegador — a segunda
 * tentativa do cliente (#859) nascia sem credencial e a sessao caia
 * com a familia ainda valida. Agora so a recusa definitiva para a
 * familia (reuso, teto da familia, conta desativada) limpa os cookies;
 * a resgatavel devolve o 401 sem tocar neles.
 */
class RefreshCookieClearIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    private MvcResult refresh(Cookie refreshCookie) throws Exception {
        var request = post("/auth/refresh-token").header("X-Requested-With", "XMLHttpRequest");
        if (refreshCookie != null) {
            request.cookie(refreshCookie);
        }
        return mockMvc.perform(request).andReturn();
    }

    /** A resposta manda apagar o cookie (valor vazio, maxAge zero)? */
    private boolean clearsCookie(MvcResult result, String name) {
        Cookie[] cookies = result.getResponse().getCookies();
        if (cookies == null) {
            return false;
        }
        return Arrays.stream(cookies).anyMatch(cookie -> name.equals(cookie.getName()) && cookie.getMaxAge() == 0);
    }

    private void assertDoesNotClearSessionCookies(MvcResult result) {
        assertThat(clearsCookie(result, JwtTokenService.REFRESH_COOKIE_NAME)).isFalse();
        assertThat(clearsCookie(result, JwtTokenService.COOKIE_NAME)).isFalse();
    }

    private RefreshToken liveTokenOf(String username) {
        return refreshTokenRepository.findAll().stream()
                .filter(token -> token.getUser().getUsername().equals(username))
                .filter(token -> token.getReplacedAt() == null && token.getRevokedAt() == null)
                .findFirst()
                .orElseThrow();
    }

    @Test
    void recusaComCookieMaisNovoJaGravadoNaoApagaERetryRenovaASessao() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        // Outra superficie rotaciona primeiro: o navegador passa a
        // guardar o cookie novo, valido, da mesma familia.
        Cookie newer = refresh(login.refreshCookie()).getResponse().getCookie(JwtTokenService.REFRESH_COOKIE_NAME);
        assertThat(newer).isNotNull();

        // A requisicao em voo da primeira superficie e recusada com um
        // token velho desconhecido. A resposta NAO pode mandar apagar
        // os cookies: no navegador, a limpeza cairia sobre o cookie
        // novo, nao sobre o apresentado.
        MvcResult refused = refresh(new Cookie(JwtTokenService.REFRESH_COOKIE_NAME, "valor-velho-910"));
        assertThat(refused.getResponse().getStatus()).isEqualTo(401);
        assertThat(refused.getResponse().getContentAsString()).contains("SESSION_EXPIRED");
        assertDoesNotClearSessionCookies(refused);

        // O retry do cliente (#859) rele o cookie vigente — o novo —
        // e renova a sessao.
        assertThat(refresh(newer).getResponse().getStatus()).isEqualTo(204);
    }

    @Test
    void recusaSemCookieNaoLimpaCookies() throws Exception {
        MvcResult result = refresh(null);

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertDoesNotClearSessionCookies(result);
    }

    @Test
    void tokenExpiradoNaoLimpaCookies() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        RefreshToken live = liveTokenOf("maria");
        live.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        refreshTokenRepository.saveAndFlush(live);

        // A expiracao e do token apresentado; um irmao mais novo da
        // familia pode estar valido no navegador.
        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertDoesNotClearSessionCookies(result);
    }

    @Test
    void tokenRevogadoNaoLimpaCookies() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        mockMvc.perform(post("/auth/logout").cookie(login.refreshCookie())).andReturn();

        // O logout ja limpou os cookies na propria resposta; a recusa
        // do refresh com o token revogado nao precisa — nem pode —
        // limpar de novo: um login novo pode ja ter gravado cookie.
        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertDoesNotClearSessionCookies(result);
    }

    @Test
    void reusoSegueLimpandoCookiesERevogandoFamilia() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        Cookie rotated = refresh(login.refreshCookie()).getResponse().getCookie(JwtTokenService.REFRESH_COOKIE_NAME);

        // Passada a tolerancia de corrida entre superficies, reusar o
        // token substituido revoga a familia: recusa definitiva, e a
        // resposta continua limpando os cookies como antes da #910.
        refreshTokenRepository.findAll().stream()
                .filter(token -> token.getUser().getUsername().equals("maria"))
                .filter(token -> token.getReplacedAt() != null)
                .forEach(token -> {
                    token.setReplacedAt(token.getReplacedAt().minusMinutes(1));
                    refreshTokenRepository.saveAndFlush(token);
                });

        MvcResult reuse = refresh(login.refreshCookie());
        assertThat(reuse.getResponse().getStatus()).isEqualTo(401);
        assertThat(clearsCookie(reuse, JwtTokenService.REFRESH_COOKIE_NAME)).isTrue();
        assertThat(refresh(rotated).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void familiaExpiradaSegueLimpandoCookies() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        RefreshToken live = liveTokenOf("maria");
        // Fim natural da familia pelo caminho real (#960): o create()
        // trunca o expiresAt de todo token no teto da familia, entao
        // quando o teto passa, o token vigente esta expirado junto —
        // o estado e os dois prazos no passado, com o expiresAt
        // truncado no familyExpiresAt. (Antes o teste mexia so no
        // teto, um estado que a emissao nunca produz, e o motivo real
        // TOKEN_EXPIRED passava despercebido.)
        LocalDateTime familyEnd = LocalDateTime.now().minusMinutes(1);
        live.setFamilyExpiresAt(familyEnd);
        live.setExpiresAt(familyEnd);
        refreshTokenRepository.saveAndFlush(live);

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertThat(clearsCookie(result, JwtTokenService.REFRESH_COOKIE_NAME)).isTrue();
    }

    @Test
    void contaDesativadaSegueLimpandoCookies() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        User user = userRepository.findByUsernameIgnoreCase("maria");
        user.setDisabledAt(LocalDateTime.now());
        userRepository.saveAndFlush(user);
        entityManager.flush();
        entityManager.clear();

        MvcResult result = refresh(login.refreshCookie());

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertThat(clearsCookie(result, JwtTokenService.REFRESH_COOKIE_NAME)).isTrue();
    }
}
