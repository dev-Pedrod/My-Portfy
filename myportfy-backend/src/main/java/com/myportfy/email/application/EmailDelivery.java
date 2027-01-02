package com.myportfy.email.application;

import com.myportfy.email.infrastructure.EmailMessage;
import com.myportfy.email.infrastructure.EmailPlainText;
import com.myportfy.email.infrastructure.EmailProvider;
import com.myportfy.shared.domain.EmailException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatusCode;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Entrega pela escada de provedores (#861): tenta cada provedor
 * configurado na ordem de prioridade (hoje Brevo > Resend > SMTP) e
 * desce para o próximo SOMENTE quando a recusa é por cota/limite
 * (quota, HTTP 429, 5xx, erro de rede/transporte). Recusa de validação
 * (4xx) reprova igual em qualquer provedor, então propaga na hora, sem
 * failover. Envio confirmado encerra a escada — nunca duplica.
 *
 * <p>O orçamento é por provedor ({@link EmailBudget}): provedor sem
 * orçamento é pulado sem tentativa; a reserva de uma tentativa recusada
 * é devolvida. Se nenhum degrau tiver orçamento, essencial lança
 * {@link EmailException} e o digest retorna false (adiado). Se todos os
 * degraus tentados recusarem por cota/limite, a última recusa propaga.
 */
@Component
@Slf4j
public class EmailDelivery {

    private final List<EmailProvider> providers;
    private final MeterRegistry meters;
    private final EmailBudget budget;
    private final Tracer tracer;

    public EmailDelivery(List<EmailProvider> providers, MeterRegistry meters, EmailBudget budget, Tracer tracer) {
        this.providers = providers;
        this.meters = meters;
        this.budget = budget;
        this.tracer = tracer;
    }

    public boolean canDeliverToAnyRecipient() {
        // Quem decide é o provedor que entregaria: se ele só entrega
        // ao dono da conta (domínio de teste) ou não tem remetente
        // válido, o cadastro não pode prometer o e-mail.
        return activeProvider().map(EmailProvider::canDeliverToAnyRecipient).orElse(false);
    }

    boolean deliver(String from, String to, String subject, String html, EmailBudget.Priority priority)
            throws Exception {
        return deliver(from, to, subject, html, priority, null, Map.of());
    }

    boolean deliver(
            String from,
            String to,
            String subject,
            String html,
            EmailBudget.Priority priority,
            Long templateId,
            Map<String, Object> params)
            throws Exception {
        List<EmailProvider> configured =
                providers.stream().filter(EmailProvider::isConfigured).toList();
        if (configured.isEmpty()) {
            throw new IllegalStateException("Nenhum provedor de e-mail configurado");
        }
        // Texto puro gerado do mesmo HTML (#1219): todo envio sai
        // com as duas partes, qualquer que seja o chamador.
        String text = EmailPlainText.fromHtml(html);
        EmailMessage message = new EmailMessage(from, to, subject, html, text, templateId, params);
        Exception lastRefusal = null;
        boolean attempted = false;
        for (EmailProvider provider : configured) {
            String providerName = provider.name() != null ? provider.name() : "unknown";
            if (!budget.tryReserve(providerName, priority)) {
                log.info("Email provider {} skipped: budget exhausted for this priority", providerName);
                continue;
            }
            attempted = true;
            try {
                sendWithMetrics(provider, providerName, message);
                return true;
            } catch (Exception failure) {
                budget.release(providerName);
                if (!isFailoverEligible(failure)) {
                    throw failure;
                }
                lastRefusal = failure;
                log.warn(
                        "Email provider {} refused delivery ({}); failing over to the next provider",
                        providerName,
                        refusalReason(failure));
            }
        }
        if (!attempted) {
            if (priority == EmailBudget.Priority.ESSENTIAL) {
                throw new EmailException("Limite diário de e-mails atingido. Tente novamente amanhã.");
            }
            return false;
        }
        throw lastRefusal;
    }

    /** Uma tentativa de envio com a métrica/span do provedor tentado. */
    private void sendWithMetrics(EmailProvider provider, String providerName, EmailMessage message) throws Exception {
        // Métrica do provedor: nome fechado (brevo/resend/smtp),
        // operação e desfecho — nunca destinatário nem conteúdo.
        Timer.Sample sample = Timer.start(meters);
        // Span filho da request: provedor/operação/desfecho, nunca
        // destinatário ou conteúdo da mensagem.
        Span span = tracer.nextSpan()
                .name("provider email_send")
                .tag("provider.operation", "email_send")
                .start();
        String outcome = "failure";
        try (var scope = tracer.withSpan(span)) {
            provider.send(message);
            outcome = "success";
        } finally {
            span.tag("provider.name", providerName)
                    .tag("provider.outcome", outcome)
                    .end();
            sample.stop(Timer.builder("myportfy.provider.requests")
                    .description("Chamadas a provedores externos por desfecho")
                    .tag("provider", providerName)
                    .tag("operation", "email_send")
                    .tag("outcome", outcome)
                    .register(meters));
        }
    }

    /**
     * A recusa desce a escada? Só cota/limite e transporte: HTTP 429,
     * 402 ou 5xx; 4xx cujo corpo sinaliza cota (o Brevo devolve 400 com
     * a cota no texto); erro de rede HTTP; falha de transporte SMTP.
     * 4xx de validação e erro de configuração/programação, não.
     */
    static boolean isFailoverEligible(Throwable failure) {
        if (failure instanceof RestClientResponseException response) {
            HttpStatusCode status = response.getStatusCode();
            if (status.is5xxServerError() || status.value() == 429 || status.value() == 402) {
                return true;
            }
            return status.is4xxClientError()
                    && response.getResponseBodyAsString()
                            .toLowerCase(Locale.ROOT)
                            .contains("quota");
        }
        return failure instanceof ResourceAccessException || failure instanceof MailException;
    }

    private static String refusalReason(Throwable failure) {
        if (failure instanceof RestClientResponseException response) {
            return "HTTP " + response.getStatusCode().value();
        }
        if (failure instanceof ResourceAccessException) {
            return "network error";
        }
        if (failure instanceof MailException) {
            return "mail transport error";
        }
        return failure.getClass().getSimpleName();
    }

    private Optional<EmailProvider> activeProvider() {
        return providers.stream().filter(EmailProvider::isConfigured).findFirst();
    }
}
