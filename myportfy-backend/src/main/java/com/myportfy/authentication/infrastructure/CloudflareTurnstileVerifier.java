package com.myportfy.authentication.infrastructure;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.myportfy.authentication.application.CaptchaVerifier;
import jakarta.annotation.PostConstruct;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * Adaptador Cloudflare Turnstile da porta {@link CaptchaVerifier}
 * (#880): valida o token no {@code siteverify} com a secret de env.
 * Sem secret, o desafio nasce desligado e o fato fica em log na
 * subida — ambiente real sempre configura a chave. Erro de rede ou
 * resposta inesperada do provedor conta como token inválido
 * (falha fechado): cadastro e recuperação não completam sem um
 * "sim" explícito da Cloudflare.
 */
@Component
@Slf4j
public class CloudflareTurnstileVerifier implements CaptchaVerifier {

    private final RestClient restClient;
    private final TurnstileProperties properties;

    public CloudflareTurnstileVerifier(
            @Qualifier("captchaRestClient") RestClient restClient, TurnstileProperties properties) {
        this.restClient = restClient;
        this.properties = properties;
    }

    @PostConstruct
    void logStartupState() {
        if (properties.isConfigured()) {
            log.info("Desafio anti-robô (Turnstile) ativo.");
            if (properties.isTestWidgetActive()) {
                log.warn("Widget de TESTE do Turnstile ATIVO (#1231): o front emite o token"
                        + " localmente. Isso só pode aparecer no ambiente de testes.");
            }
        } else {
            log.warn("TURNSTILE_SECRET_KEY ausente: desafio anti-robô DESLIGADO neste ambiente.");
        }
    }

    @Override
    public boolean isEnabled() {
        return properties.isConfigured();
    }

    @Override
    public boolean isTestWidgetActive() {
        return properties.isConfigured() && properties.isTestWidgetActive();
    }

    @Override
    public boolean verify(String token, String remoteIp) {
        if (!isEnabled() || token == null || token.isBlank()) {
            return false;
        }
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("secret", properties.secretKey());
        form.add("response", token);
        if (remoteIp != null && !remoteIp.isBlank()) {
            // O IP que a aplicação já resolveu do cliente (cadeia de
            // proxies validada), nunca um header cru novo.
            form.add("remoteip", remoteIp);
        }
        try {
            SiteverifyResponse response = restClient
                    .post()
                    .uri(properties.siteverifyUrl())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(SiteverifyResponse.class);
            if (response == null || !response.success()) {
                log.warn(
                        "Turnstile recusou o token (error-codes: {}).",
                        response == null ? "sem resposta" : response.errorCodes());
                return false;
            }
            return true;
        } catch (RuntimeException e) {
            // Falha fechado, sem vazar detalhe do provedor nem segredo.
            log.warn("Falha ao verificar o token no Turnstile ({}); tratando como inválido.", e.getMessage());
            return false;
        }
    }

    /** Resposta do siteverify: só o veredito e os códigos de erro importam. */
    record SiteverifyResponse(boolean success, @JsonProperty("error-codes") List<String> errorCodes) {}
}
