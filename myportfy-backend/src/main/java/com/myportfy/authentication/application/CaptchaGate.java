package com.myportfy.authentication.application;

import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.shared.domain.CaptchaInvalidException;
import com.myportfy.shared.domain.CaptchaRequiredException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

/**
 * Regra do desafio anti-robô nos fluxos sensíveis (#880), sobre a
 * porta {@link CaptchaVerifier}:
 *
 * <ul>
 *   <li>Cadastro e recuperação de senha: desafio obrigatório —
 *       {@link #requireValid} reprova antes de qualquer efeito.</li>
 *   <li>Login: progressivo — só exige depois do limiar de falhas
 *       do {@link LoginFailureTracker}; o filtro de login traduz o
 *       {@link Verdict} para a resposta dele.</li>
 * </ul>
 *
 * Sem provedor configurado no ambiente, nada é exigido (desafio
 * desligado, registrado na subida pelo adaptador).
 */
@Service
public class CaptchaGate {

    /** Desfecho de uma conferência de token, sem exceção. */
    public enum Verdict {
        /** Desafio desligado no ambiente ou token aceito. */
        VALID,
        /** Token ausente/em branco. */
        REQUIRED,
        /** Token presente, mas recusado pelo provedor. */
        INVALID
    }

    private final CaptchaVerifier verifier;
    private final LoginFailureTracker loginFailures;
    private final ClientIpResolver clientIp;

    public CaptchaGate(CaptchaVerifier verifier, LoginFailureTracker loginFailures, ClientIpResolver clientIp) {
        this.verifier = verifier;
        this.loginFailures = loginFailures;
        this.clientIp = clientIp;
    }

    /**
     * O desafio está exigido neste ambiente? É a fonte única que as
     * telas consultam (#905): quem decide é a secret do servidor —
     * a site key do front, sozinha, não liga nem desliga nada.
     */
    public boolean isChallengeEnabled() {
        return verifier.isEnabled();
    }

    /**
     * O widget de teste está ativo (#1231)? Só com o desafio ligado:
     * sem desafio, não há widget nenhum para substituir.
     */
    public boolean isTestWidgetActive() {
        return verifier.isEnabled() && verifier.isTestWidgetActive();
    }

    /**
     * Fluxo obrigatório (cadastro/recuperação): sem token →
     * {@link CaptchaRequiredException}; token recusado →
     * {@link CaptchaInvalidException}. O IP é o que a aplicação já
     * resolve para o rate limit (cadeia de proxies validada).
     */
    public void requireValid(String token, HttpServletRequest request) {
        switch (check(token, clientIp.resolve(request))) {
            case REQUIRED -> throw new CaptchaRequiredException();
            case INVALID -> throw new CaptchaInvalidException();
            case VALID -> {
                // Segue o fluxo.
            }
        }
    }

    /** Conferência crua de um token para o IP dado, sem lançar. */
    public Verdict check(String token, String remoteIp) {
        if (!verifier.isEnabled()) {
            return Verdict.VALID;
        }
        if (token == null || token.isBlank()) {
            return Verdict.REQUIRED;
        }
        return verifier.verify(token, remoteIp) ? Verdict.VALID : Verdict.INVALID;
    }

    /**
     * Veredito do login progressivo para esta tentativa: sem
     * exigência (desafio desligado ou par abaixo do limiar) →
     * {@link Verdict#VALID} sem nem olhar o token; com exigência,
     * vale a conferência normal do token apresentado.
     */
    public Verdict loginVerdict(String identifier, String token, HttpServletRequest request) {
        if (!challengeRequired(identifier, request)) {
            return Verdict.VALID;
        }
        return check(token, clientIp.resolve(request));
    }

    private boolean challengeRequired(String identifier, HttpServletRequest request) {
        return verifier.isEnabled() && loginFailures.challengeRequired(identifier, clientIp.resolve(request));
    }

    /** Credencial recusada no login: soma na janela do par. */
    public void recordLoginFailure(String identifier, HttpServletRequest request) {
        if (verifier.isEnabled()) {
            loginFailures.recordFailure(identifier, clientIp.resolve(request));
        }
    }

    /** Login bem-sucedido: a exigência do par cai na hora. */
    public void clearLoginFailures(String identifier, HttpServletRequest request) {
        loginFailures.clear(identifier, clientIp.resolve(request));
    }
}
