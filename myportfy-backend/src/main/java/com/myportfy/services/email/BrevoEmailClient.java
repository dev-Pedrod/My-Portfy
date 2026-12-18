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
 * Envio de e-mail pela API HTTPS do Brevo (POST /v3/smtp/email).
 *
 * Provedor preferencial: o plano free (300 e-mails/dia) permite verificar um
 * remetente individual (single sender, ex.: um Gmail) e enviar para qualquer
 * destinatário sem domínio próprio — diferente do Resend, cujo domínio de
 * teste (onboarding@resend.dev) só entrega ao dono da conta. Quando
 * BREVO_API_KEY está presente, o EmailServiceImpl usa este cliente; sem a
 * chave, cai para o Resend e depois para o Google SMTP.
 *
 * EMAIL_FROM aceita "Nome <email>" ou só o e-mail; o endereço precisa ser o
 * sender verificado na conta Brevo, senão a API rejeita o envio.
 */
@Component
@Slf4j
public class BrevoEmailClient {

    static final String DEFAULT_SENDER_NAME = "My-Portfy";

    private final RestClient restClient;
    private final String apiKey;
    private final Sender sender;

    public BrevoEmailClient(RestClient.Builder builder,
                            @Value("${brevo.api-key:}") String apiKey,
                            @Value("${email.from:onboarding@resend.dev}") String from,
                            @Value("${brevo.base-url:https://api.brevo.com}") String baseUrl) {
        this.restClient = builder.baseUrl(baseUrl).build();
        this.apiKey = apiKey;
        this.sender = parseSender(from);
    }

    public boolean isConfigured() {
        return StringUtils.hasText(apiKey);
    }

    /**
     * Remetente utilizável para qualquer destinatário: e-mail válido e fora
     * do domínio de teste do Resend (default de EMAIL_FROM). Com a chave do
     * Brevo presente mas remetente de teste/inválido, o envio seria rejeitado
     * pela API — então não dá para prometer entrega ao usuário cadastrado.
     */
    public boolean hasDeliverableSender() {
        return sender != null
                && !sender.email().toLowerCase().contains("onboarding@resend.dev");
    }

    /**
     * Parse de EMAIL_FROM: "Nome <email>" ou "email" puro (nome padrão
     * My-Portfy). Retorna null quando não há um e-mail válido no valor.
     */
    static Sender parseSender(String from) {
        if (!StringUtils.hasText(from)) {
            return null;
        }
        String value = from.trim();
        String name = DEFAULT_SENDER_NAME;
        String email = value;
        int open = value.indexOf('<');
        int close = value.indexOf('>', open + 1);
        if (open >= 0 && close > open) {
            String parsedName = value.substring(0, open).trim()
                    .replaceAll("^\"|\"$", "").trim();
            if (StringUtils.hasText(parsedName)) {
                name = parsedName;
            }
            email = value.substring(open + 1, close).trim();
        }
        if (!isValidEmail(email)) {
            return null;
        }
        return new Sender(name, email);
    }

    private static boolean isValidEmail(String email) {
        return StringUtils.hasText(email)
                && email.matches("^[^@\\s<>]+@[^@\\s<>]+\\.[^@\\s<>]+$");
    }

    record Sender(String name, String email) {
    }

    /**
     * @param replyTo remetente original (e-mails privados entre usuários);
     *                o "sender" é sempre o endereço verificado configurado,
     *                pois o Brevo só aceita senders verificados.
     */
    public void send(String to, String subject, String html, String replyTo) {
        if (sender == null) {
            throw new IllegalStateException(
                    "EMAIL_FROM inválido para o Brevo: configure um sender verificado");
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sender", Map.of("name", sender.name(), "email", sender.email()));
        payload.put("to", List.of(Map.of("email", to)));
        payload.put("subject", subject);
        payload.put("htmlContent", html);
        if (StringUtils.hasText(replyTo)) {
            payload.put("replyTo", Map.of("email", replyTo.trim()));
        }

        try {
            restClient.post()
                    .uri("/v3/smtp/email")
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Email sent via Brevo to: {}", to);
        } catch (RestClientResponseException e) {
            // Sem segredos no log: só status e corpo de erro da API.
            log.error("Brevo API rejected email to {}: status {} body {}",
                    to, e.getStatusCode(), e.getResponseBodyAsString());
            throw e;
        } catch (Exception e) {
            log.error("Failed to send email via Brevo to {}", to, e);
            throw e;
        }
    }
}
