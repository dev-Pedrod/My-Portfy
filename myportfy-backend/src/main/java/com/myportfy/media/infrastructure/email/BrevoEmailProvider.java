package com.myportfy.media.infrastructure.email;
import com.myportfy.media.domain.Email;

import lombok.extern.slf4j.Slf4j;
import com.myportfy.media.infrastructure.BrevoProperties;
import com.myportfy.media.infrastructure.EmailProperties;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import com.myportfy.media.infrastructure.HttpTimeouts;
import java.time.Duration;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Provedor Brevo de e-mail: envio pela API HTTPS (POST /v3/smtp/email).
 *
 * Provedor preferencial: o plano free (300 e-mails/dia) permite verificar um
 * remetente individual (single sender, ex.: um Gmail) e enviar para qualquer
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

    public BrevoEmailProvider(RestClient.Builder builder, BrevoProperties brevo,
                              EmailProperties email) {
        this.restClient = builder.baseUrl(brevo.baseUrl())
                .requestFactory(HttpTimeouts.factory(
                        Duration.ofSeconds(3), Duration.ofSeconds(10)))
                .build();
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
        String to = message.to();
        String subject = message.subject();
        String html = message.html();
        String replyTo = message.replyTo();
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
