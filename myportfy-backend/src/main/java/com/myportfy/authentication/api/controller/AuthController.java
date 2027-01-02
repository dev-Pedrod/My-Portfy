package com.myportfy.authentication.api.controller;

import com.myportfy.authentication.api.response.AuthConfigResponse;
import com.myportfy.authentication.application.AuthSessionService;
import com.myportfy.authentication.application.CaptchaGate;
import com.myportfy.authentication.application.RefreshRefusedException;
import com.myportfy.authentication.application.RefreshRequestGuard;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.RequestAccountReactivation;
import com.myportfy.authentication.application.RequestPasswordReset;
import com.myportfy.authentication.application.ResendConfirmation;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimitProperties;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import com.myportfy.shared.api.response.ErrorResponse;
import com.myportfy.shared.domain.SessionExpiredException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.Arrays;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("auth/")
public class AuthController {

    private final AuthSessionService authSession;
    private final RefreshTokenService refreshTokens;
    private final RateLimiter rateLimiter;
    private final RateLimitProperties rateLimitProperties;
    private final ClientIpResolver clientIp;
    private final RefreshRequestGuard requestGuard;
    private final RequestPasswordReset passwordReset;
    private final RequestAccountReactivation accountReactivation;
    private final ResendConfirmation resendConfirmation;
    private final CaptchaGate captchaGate;

    public AuthController(
            AuthSessionService authSession,
            RefreshTokenService refreshTokens,
            RateLimiter rateLimiter,
            RateLimitProperties rateLimitProperties,
            ClientIpResolver clientIp,
            RefreshRequestGuard requestGuard,
            RequestPasswordReset passwordReset,
            RequestAccountReactivation accountReactivation,
            ResendConfirmation resendConfirmation,
            CaptchaGate captchaGate) {
        this.authSession = authSession;
        this.refreshTokens = refreshTokens;
        this.rateLimiter = rateLimiter;
        this.rateLimitProperties = rateLimitProperties;
        this.clientIp = clientIp;
        this.requestGuard = requestGuard;
        this.passwordReset = passwordReset;
        this.accountReactivation = accountReactivation;
        this.resendConfirmation = resendConfirmation;
        this.captchaGate = captchaGate;
    }

    /**
     * Configuração pública das telas de entrada (#905): se o desafio
     * anti-robô está exigido neste ambiente. Fonte única do estado —
     * o front só renderiza o widget e só trava os envios quando o
     * servidor exige; sem a site key dele, mostra erro de
     * configuração em vez de um formulário que submete para um beco.
     * Público e mínimo por desenho: um booleano, nenhum segredo.
     */
    @GetMapping("/config")
    public AuthConfigResponse config() {
        return AuthConfigResponse.from(captchaGate.isChallengeEnabled(), captchaGate.isTestWidgetActive());
    }

    /**
     * Renova a sessao a partir do refresh token (cookie httpOnly de
     * caminho restrito): rotaciona o refresh, emite access token curto
     * novo. Publico porque o access pode ja ter expirado; a protecao e
     * o proprio refresh token + SameSite=Lax + header customizado
     * obrigatorio (CSRF: formulario cross-site nao define header) +
     * rate limit por IP. Refresh recusado: 401 SESSION_EXPIRED; os
     * cookies so sao limpos quando a recusa e definitiva para a
     * familia (#910) — na resgatavel, a limpeza apagaria tambem um
     * cookie mais novo de outra superficie e a segunda tentativa do
     * cliente (#859) nasceria sem credencial.
     */
    @PostMapping("/refresh-token")
    public ResponseEntity<Void> refreshToken(HttpServletRequest request, HttpServletResponse response) {
        requestGuard.assertAllowed(request.getHeader("X-Requested-With"), request.getHeader("Origin"));
        RateLimiter.Decision decision =
                rateLimiter.tryAcquire("refresh:ip:" + clientIp.resolve(request), 30, Duration.ofMinutes(1));
        if (!decision.allowed()) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(decision.retryAfterSeconds()))
                    .build();
        }
        try {
            RefreshTokenService.RotatedSession session =
                    refreshTokens.rotate(cookieValue(request, authSession.refreshCookieName()));
            String token = authSession.issueAccessToken(session.principal());
            authSession.addAuthCookie(response, token);
            authSession.addRefreshCookie(response, session.refreshToken());
            // Sem o token também no cabeçalho Authorization (#926):
            // o front é cookie-only e não lia o cabeçalho — token cru
            // fora do cookie httpOnly só amplia a superfície de vazamento.
            return ResponseEntity.noContent().build();
        } catch (SessionExpiredException e) {
            // #910: limpar os cookies e ordem para o navegador apagar
            // o que ele guarda AGORA, que pode ser um cookie mais novo
            // que o da requisicao recusada. So a recusa definitiva para
            // a familia (reuso, teto da familia, conta desativada)
            // limpa; a resgatavel devolve o 401 sem tocar nos cookies,
            // e o retry do cliente (#859) rele o cookie vigente.
            if (e instanceof RefreshRefusedException refused && refused.reason().isDefinitiveForFamily()) {
                authSession.clearSessionCookies(response);
            }
            throw e;
        }
    }

    private static String cookieValue(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        return Arrays.stream(cookies)
                .filter(cookie -> name.equals(cookie.getName()))
                .map(Cookie::getValue)
                .filter(value -> value != null && !value.isBlank())
                .findFirst()
                .orElse(null);
    }

    /**
     * Logout idempotente: sempre 204 limpando os cookies, mesmo sem
     * cookie ou com sessao expirada (endpoint publico). Revoga a familia
     * do refresh token apresentado: a sessao nao renova mais. O access
     * token ja emitido continua valido ate expirar (curto, 15 min).
     */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        refreshTokens.revoke(cookieValue(request, authSession.refreshCookieName()));
        authSession.clearSessionCookies(response);
        authSession.clearPendingAuthorization(response);
        return ResponseEntity.noContent().build();
    }

    /**
     * Reenvia o e-mail de confirmação de conta para o usuário logado
     * (novo token, reusando o mesmo serviço do cadastro). 204 quando o
     * reenvio é disparado; 409 com code EMAIL_ALREADY_CONFIRMED se o
     * e-mail já estiver confirmado. Exige autenticação (403 sem sessão).
     */
    @PostMapping("/resend-confirmation")
    public ResponseEntity<?> resendAccountConfirmation(HttpServletRequest request) {
        ResendConfirmation.Result result = resendConfirmation.resend();
        return switch (result.outcome()) {
            case ALREADY_CONFIRMED -> ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(ErrorResponse.builder()
                            .code("EMAIL_ALREADY_CONFIRMED")
                            .message("Seu e-mail já foi confirmado.")
                            .build());
            case THROTTLED -> ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(result.retryAfterSeconds()))
                    .build();
            case SENT -> ResponseEntity.noContent().build();
        };
    }

    /**
     * Resposta uniforme (200) exista ou nao a conta e tenha ou nao
     * disparado e-mail: sem enumeracao de usuarios e sem email
     * bombing. Teto por e-mail+IP e por IP; acima dele, nada e
     * enviado, mas a resposta e identica.
     *
     * <p>Antes de tudo, o desafio anti-robô (#880): a rota dispara
     * e-mail e sofre abuso por script, então o token é obrigatório
     * e verificado no servidor — sem ele (ou inválido), 403
     * CAPTCHA_REQUIRED/CAPTCHA_INVALID e nenhum e-mail sai. O erro
     * do desafio não vaza existência de conta: ele é igual para
     * qualquer e-mail.</p>
     *
     * <p>E antes do desafio, um teto por IP (#902): acima dele a
     * resposta continua a uniforme (200), mas o siteverify não é
     * chamado nem o fluxo de reset roda — sem esse teto, spam com
     * token lixo gerava uma chamada ao provedor por requisição,
     * sem limite.</p>
     */
    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(
            @RequestParam String email,
            @RequestParam(value = "turnstileToken", required = false) String turnstileToken,
            HttpServletRequest request) {
        if (!forgotCaptchaBudgetAvailable(request)) {
            return ResponseEntity.ok().build();
        }
        captchaGate.requireValid(turnstileToken, request);
        passwordReset.requestReset(email, request);
        return ResponseEntity.ok().build();
    }

    /**
     * Orçamento por IP da verificação do captcha na recuperação
     * (#902), consumido antes de qualquer chamada ao provedor.
     */
    private boolean forgotCaptchaBudgetAvailable(HttpServletRequest request) {
        return rateLimiter
                .tryAcquire(
                        "forgot-captcha:ip:" + clientIp.resolve(request),
                        rateLimitProperties.forgotPerIpPerHour(),
                        Duration.ofHours(1))
                .allowed();
    }

    /**
     * Pedido de reativacao de conta excluida (#763): a resposta e
     * sempre a mesma, exista ou nao conta desativada dentro da
     * janela naquele e-mail — sem enumeracao e sem email bombing
     * (tetos por e-mail+IP e por IP no caso de uso).
     */
    @PostMapping("/reactivate")
    public ResponseEntity<Void> reactivate(
            @RequestParam(value = "email", required = false) String email, HttpServletRequest request) {
        accountReactivation.requestReactivation(email, request);
        return ResponseEntity.ok().build();
    }
}
