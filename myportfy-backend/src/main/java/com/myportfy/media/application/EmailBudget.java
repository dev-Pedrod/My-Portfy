package com.myportfy.media.application;

import com.myportfy.media.infrastructure.EmailProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Orçamento diário de e-mail do plano gratuito. A reserva dos últimos
 * 20% é só para confirmação/reset; digest de notificações para antes.
 * Contador em memória: a instância atual é única e um restart pode
 * reiniciar a contagem, então o limite configurado deve ficar abaixo
 * da cota real do provedor.
 */
@Component
public class EmailBudget {
    public enum Priority { ESSENTIAL, NON_ESSENTIAL }

    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    private final int dailyLimit;
    private final Clock clock;
    private final AtomicReference<LocalDate> day;
    private final AtomicInteger used = new AtomicInteger();

    @Autowired
    public EmailBudget(EmailProperties properties) {
        this(properties.dailyLimit(), Clock.system(ZONE));
    }

    EmailBudget(int dailyLimit, Clock clock) {
        this.dailyLimit = Math.max(0, dailyLimit);
        this.clock = clock;
        this.day = new AtomicReference<>(LocalDate.now(clock));
    }

    public synchronized boolean tryReserve(Priority priority) {
        LocalDate today = LocalDate.now(clock);
        if (!today.equals(day.get())) {
            day.set(today);
            used.set(0);
        }
        int ceiling = priority == Priority.ESSENTIAL
                ? dailyLimit
                : (int) Math.floor(dailyLimit * 0.8);
        if (used.get() >= ceiling) {
            return false;
        }
        used.incrementAndGet();
        return true;
    }

    public int usedToday() {
        return used.get();
    }
}
