package com.myportfy.email.application;

import com.myportfy.email.infrastructure.EmailMessage;
import com.myportfy.email.infrastructure.EmailProvider;
import com.myportfy.shared.domain.EmailException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/** Entrega pelo primeiro provedor configurado, com orçamento e métricas. */
@Component
@Slf4j
public class EmailDelivery {

    private static final String EMAIL_EXCEPTION_MESSAGE = "Houve um erro ao tentar enviar este email...";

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

    /**
     * Entrega pelo primeiro provedor configurado, na ordem de
     * prioridade (hoje Brevo > Resend > SMTP).
     */
    boolean deliver(String from, String to, String subject, String html, EmailBudget.Priority priority)
            throws Exception {
        return deliver(from, to, subject, html, priority, null, java.util.Map.of());
    }

    boolean deliver(
            String from,
            String to,
            String subject,
            String html,
            EmailBudget.Priority priority,
            Long templateId,
            java.util.Map<String, Object> params)
            throws Exception {
        if (!budget.tryReserve(priority)) {
            if (priority == EmailBudget.Priority.ESSENTIAL) {
                throw new EmailException("Limite diário de e-mails atingido. Tente novamente amanhã.");
            }
            return false;
        }
        // Métrica do provedor: nome fechado (brevo/resend/smtp/none),
        // operação e desfecho — nunca destinatário nem conteúdo.
        Timer.Sample sample = Timer.start(meters);
        // Span filho da request: provedor/operação/desfecho, nunca
        // destinatário ou conteúdo da mensagem.
        Span span = tracer.nextSpan()
                .name("provider email_send")
                .tag("provider.operation", "email_send")
                .start();
        String providerName = "none";
        String outcome = "failure";
        try (var scope = tracer.withSpan(span)) {
            EmailProvider provider = activeProvider()
                    .orElseThrow(() -> new IllegalStateException("Nenhum provedor de e-mail configurado"));
            providerName = provider.name() != null ? provider.name() : "unknown";
            provider.send(new EmailMessage(from, to, subject, html, templateId, params));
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
        return true;
    }

    private Optional<EmailProvider> activeProvider() {
        return providers.stream().filter(EmailProvider::isConfigured).findFirst();
    }
}
