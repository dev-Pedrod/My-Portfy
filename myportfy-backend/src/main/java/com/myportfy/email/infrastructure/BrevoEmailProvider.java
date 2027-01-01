package com.myportfy.email.infrastructure;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Provedor Brevo de e-mail: envio pela API HTTPS (POST /v3/smtp/email).
 *
 * Provedor preferencial: o plano free (300 e-mails/dia) permite verificar um
 * remetente individual (single sender, ex.: um e-mail pessoal) e enviar para qualquer
 * destinatário sem domínio próprio — diferente do Resend, cujo domínio de
 * teste (onboarding@resend.dev) só entrega ao dono da conta. Selecionado
 * quando BREVO_API_KEY está presente (prioridade 10).
 *
 * EMAIL_FROM aceita "Nome <email>" ou só o e-mail; o endereço precisa ser o
 * sender verificado na conta Brevo, senão a API rejeita o envio.
 */
@Component
@Slf4j
public class BrevoEmailProvider implements EmailProvider {

    private final RestClient restClient;
    private final String apiKey;
    private final EmailSenderAddress sender;

    public BrevoEmailProvider(
            @Qualifier("emailRestClient") RestClient restClient, BrevoProperties brevo, EmailProperties email) {
        this.restClient = restClient.mutate().baseUrl(brevo.baseUrl()).build();
        this.apiKey = brevo.apiKey();
        this.sender = EmailSenderAddress.parse(email.from());
    }

    @Override
    public String name() {
        return "brevo";
    }

    /** Preferencial: sender verificado sem domínio próprio, 300/dia free. */
    @Override
    public int priority() {
        return 10;
    }

    @Override
    public boolean isConfigured() {
        return StringUtils.hasText(apiKey);
    }

    /**
     * Remetente utilizável para qualquer destinatário: e-mail válido e fora
     * do domínio de teste do Resend (default de EMAIL_FROM). Com a chave do
     * Brevo presente mas remetente de teste/inválido, o envio seria rejeitado
     * pela API — então não dá para prometer entrega ao usuário cadastrado.
     */
    @Override
    public boolean canDeliverToAnyRecipient() {
        return sender != null && !sender.isTestDomainSender();
    }

    /**
     * O "sender" é sempre o endereço verificado configurado, pois o
     * Brevo só aceita senders verificados; o autor original de e-mails
     * privados vai como replyTo.
     */
    @Override
    public void send(EmailMessage message) {
        if (sender == null) {
            throw new IllegalStateException("EMAIL_FROM inválido para o Brevo: configure um sender verificado");
        }
        if (message.hasTemplate()) {
            try {
                post(payload(message, true));
                log.info(
                        "Email sent via Brevo template {} to: {}",
                        message.templateId(),
                        EmailAddressMask.mask(message.to()));
                return;
            } catch (RestClientResponseException e) {
                // Template ausente/inválido/desativado no painel: a API
                // rejeitou sem enviar, então o HTML do código entra como
                // fallback. Erro de rede não cai aqui (envio ambíguo).
                log.warn(
                        "Brevo template {} rejected (status {}), " + "falling back to code HTML for {}",
                        message.templateId(),
                        e.getStatusCode(),
                        EmailAddressMask.mask(message.to()));
            }
        }
        try {
            post(payload(message, false));
            log.info("Email sent via Brevo to: {}", EmailAddressMask.mask(message.to()));
        } catch (RestClientResponseException e) {
            // Sem segredos no log: só status e corpo de erro da API.
            log.error(
                    "Brevo API rejected email to {}: status {} body {}",
                    EmailAddressMask.mask(message.to()),
                    e.getStatusCode(),
                    e.getResponseBodyAsString());
            throw e;
        } catch (Exception e) {
            log.error("Failed to send email via Brevo to {}", EmailAddressMask.mask(message.to()), e);
            throw e;
        }
    }

    private Map<String, Object> payload(EmailMessage message, boolean template) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sender", Map.of("name", sender.name(), "email", sender.email()));
        payload.put("to", List.of(Map.of("email", message.to())));
        payload.put("subject", message.subject());
        if (template) {
            // Template editável no painel do Brevo (sem deploy); as
            // variáveis vão em params e o assunto acima sobrescreve o
            // do template.
            payload.put("templateId", message.templateId());
            payload.put("params", message.params() == null ? Map.of() : message.params());
        } else {
            payload.put("htmlContent", message.html());
            if (StringUtils.hasText(message.text())) {
                payload.put("textContent", message.text());
            }
        }
        if (StringUtils.hasText(message.replyTo())) {
            payload.put("replyTo", Map.of("email", message.replyTo().trim()));
        }
        return payload;
    }

    private void post(Map<String, Object> payload) {
        restClient
                .post()
                .uri("/v3/smtp/email")
                .header("api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .toBodilessEntity();
    }
}
