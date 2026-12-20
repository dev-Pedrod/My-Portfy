package com.myportfy.media.infrastructure.email;
import com.myportfy.media.domain.Email;

import lombok.extern.slf4j.Slf4j;
import com.myportfy.media.infrastructure.EmailProperties;
import com.myportfy.media.infrastructure.ResendProperties;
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
 * Provedor Resend de e-mail: envio pela API HTTPS (POST /emails).
 *
 * Existe porque hosts free (ex.: Render) bloqueiam as portas de saida SMTP,
 * entao o Google SMTP nao funciona la. Selecionado quando RESEND_API_KEY
 * esta presente e o Brevo nao (prioridade 20).
 */
@Component
@Slf4j
public class ResendEmailProvider implements EmailProvider {

    private final RestClient restClient;
    private final String apiKey;
    private final String from;

    public ResendEmailProvider(RestClient.Builder builder, ResendProperties resend,
                               EmailProperties email) {
        this.restClient = builder.baseUrl(resend.baseUrl())
                .requestFactory(HttpTimeouts.factory(
                        Duration.ofSeconds(3), Duration.ofSeconds(10)))
                .build();
        this.apiKey = resend.apiKey();
        this.from = email.from();
    }

    @Override
    public String name() {
        return "resend";
    }

    @Override
    public int priority() {
        return 20;
    }

    @Override
    public boolean isConfigured() {
        return StringUtils.hasText(apiKey);
    }

    /**
     * Remetente do domínio de teste do Resend: só entrega para o e-mail
     * do dono da conta, não para usuários reais. Produção exige domínio
     * próprio verificado (SPF/DKIM) e EMAIL_FROM desse domínio.
     */
    @Override
    public boolean canDeliverToAnyRecipient() {
        return !EmailSenderAddress.isTestDomainSender(from);
    }

    /**
     * O "from" e sempre o endereco configurado, pois o Resend so aceita
     * dominios verificados (ou onboarding@resend.dev); o autor original
     * de e-mails privados vai como reply_to.
     */
    @Override
    public void send(EmailMessage message) {
        String to = message.to();
        String subject = message.subject();
        String html = message.html();
        String replyTo = message.replyTo();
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
