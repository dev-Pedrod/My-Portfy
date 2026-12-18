package com.myportfy.services.email;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Envio de e-mail pela API HTTPS do Resend (POST /emails).
 *
 * Existe porque hosts free (ex.: Render) bloqueiam as portas de saida SMTP,
 * entao o Google SMTP nao funciona la. Quando RESEND_API_KEY esta presente,
 * o EmailServiceImpl usa este cliente; sem a chave, cai para o SMTP atual.
 */
@Component
@Slf4j
public class ResendEmailClient {

    private final RestClient restClient;
    private final String apiKey;
    private final String from;

    public ResendEmailClient(RestClient.Builder builder,
                             @Value("${resend.api-key:}") String apiKey,
                             @Value("${email.from:onboarding@resend.dev}") String from,
                             @Value("${resend.base-url:https://api.resend.com}") String baseUrl) {
        this.restClient = builder.baseUrl(baseUrl).build();
        this.apiKey = apiKey;
        this.from = from;
    }

    public boolean isConfigured() {
        return StringUtils.hasText(apiKey);
    }

    /**
     * Remetente do domínio de teste do Resend: só entrega para o e-mail
     * do dono da conta, não para usuários reais. Produção exige domínio
     * próprio verificado (SPF/DKIM) e EMAIL_FROM desse domínio.
     */
    public boolean usesTestDomainSender() {
        return from != null && from.toLowerCase().contains("onboarding@resend.dev");
    }

    /**
     * @param replyTo remetente original (e-mails privados entre usuarios);
     *                o "from" e sempre o endereco configurado, pois o Resend
     *                so aceita dominios verificados (ou onboarding@resend.dev).
     */
    public void send(String to, String subject, String html, String replyTo) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("from", from);
        payload.put("to", List.of(to));
        payload.put("subject", subject);
        payload.put("html", html);
        if (StringUtils.hasText(replyTo)) {
            payload.put("reply_to", replyTo);
        }

        try {
            restClient.post()
                    .uri("/emails")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Email sent via Resend to: {}", to);
        } catch (RestClientResponseException e) {
            // Sem segredos no log: so status e corpo de erro da API.
            log.error("Resend API rejected email to {}: status {} body {}",
                    to, e.getStatusCode(), e.getResponseBodyAsString());
            throw e;
        } catch (Exception e) {
            log.error("Failed to send email via Resend to {}", to, e);
            throw e;
        }
    }
}
