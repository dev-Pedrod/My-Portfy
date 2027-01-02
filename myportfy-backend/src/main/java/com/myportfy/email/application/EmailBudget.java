package com.myportfy.email.application;

import com.myportfy.email.infrastructure.EmailProperties;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Orçamento de e-mail por provedor (#861): cada degrau da escada tem o
 * seu teto, então esgotar o Brevo não bloqueia o Resend. Dentro de cada
 * provedor, a reserva dos últimos 20% é só para e-mail essencial
 * (confirmação/reset); o digest de notificações para antes. O Resend
 * tem também teto mensal (plano free), contado no mesmo relógio.
 *
 * <p>Contadores em memória, como o orçamento global que esta classe
 * substitui: a instância atual é única e um restart pode reiniciar a
 * contagem, então cada teto configurado deve ficar abaixo ou igual à
 * cota real do provedor. Persistir a contagem exigiria schema novo —
 * fora do escopo da #861.
 */
@Component
public class EmailBudget {

    public enum Priority {
        ESSENTIAL,
        NON_ESSENTIAL
    }

    /**
     * Tetos de um provedor. Limite negativo = sem teto naquela janela
     * (o SMTP, último degrau, não tem teto diário nem mensal).
     */
    public record Limits(int dailyLimit, int monthlyLimit) {
        public static final Limits UNLIMITED = new Limits(-1, -1);
    }

    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");

    private final Map<String, Limits> limitsByProvider;
    private final Clock clock;
    private final Map<String, Usage> usageByProvider = new HashMap<>();

    @Autowired
    public EmailBudget(EmailProperties properties) {
        this(
                Map.of(
                        "brevo",
                        new Limits(properties.brevoDailyLimit(), -1),
                        "resend",
                        new Limits(properties.resendDailyLimit(), properties.resendMonthlyLimit())),
                Clock.system(ZONE));
    }

    EmailBudget(Map<String, Limits> limitsByProvider, Clock clock) {
        this.limitsByProvider = limitsByProvider;
        this.clock = clock;
    }

    /**
     * Reserva uma unidade do orçamento do provedor para um envio.
     * Retorna false quando o provedor estourou o teto diário ou mensal
     * para esta prioridade — quem chama desce para o próximo degrau.
     */
    public synchronized boolean tryReserve(String providerName, Priority priority) {
        Limits limits = limitsByProvider.getOrDefault(providerName, Limits.UNLIMITED);
        Usage usage = usageFor(providerName);
        if (usage.usedDay >= ceiling(limits.dailyLimit(), priority)
                || usage.usedMonth >= ceiling(limits.monthlyLimit(), priority)) {
            return false;
        }
        usage.usedDay++;
        usage.usedMonth++;
        return true;
    }

    /**
     * Devolve a reserva de um envio que o provedor recusou: e-mail não
     * entregue não gasta a cota de quem não enviou.
     */
    public synchronized void release(String providerName) {
        Usage usage = usageFor(providerName);
        usage.usedDay = Math.max(0, usage.usedDay - 1);
        usage.usedMonth = Math.max(0, usage.usedMonth - 1);
    }

    private Usage usageFor(String providerName) {
        Usage usage = usageByProvider.computeIfAbsent(providerName, name -> new Usage());
        LocalDate today = LocalDate.now(clock);
        if (!today.equals(usage.day)) {
            usage.day = today;
            usage.usedDay = 0;
        }
        YearMonth month = YearMonth.from(today);
        if (!month.equals(usage.month)) {
            usage.month = month;
            usage.usedMonth = 0;
        }
        return usage;
    }

    private static int ceiling(int limit, Priority priority) {
        if (limit < 0) {
            return Integer.MAX_VALUE;
        }
        return priority == Priority.ESSENTIAL ? limit : (int) Math.floor(limit * 0.8);
    }

    private static final class Usage {
        private LocalDate day;
        private YearMonth month;
        private int usedDay;
        private int usedMonth;
    }
}
