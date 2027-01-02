package com.myportfy.email.application;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;
import org.junit.jupiter.api.Test;

class EmailBudgetTest {

    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-20T15:00:00Z"), ZONE);

    private EmailBudget budget(Map<String, EmailBudget.Limits> limits) {
        return new EmailBudget(limits, clock);
    }

    @Test
    void digestParaNos80PorCentoEEssencialUsaAReserva() {
        EmailBudget budget = budget(Map.of("brevo", new EmailBudget.Limits(10, -1)));
        for (int i = 0; i < 8; i++) {
            assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.NON_ESSENTIAL));
        }
        assertFalse(budget.tryReserve("brevo", EmailBudget.Priority.NON_ESSENTIAL));
        assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
        assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
        assertFalse(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
    }

    /** #861: o orçamento é por provedor — esgotar um não bloqueia o outro. */
    @Test
    void esgotarUmProvedorNaoBloqueiaOOutro() {
        EmailBudget budget = budget(Map.of(
                "brevo", new EmailBudget.Limits(2, -1),
                "resend", new EmailBudget.Limits(5, -1)));
        assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
        assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
        assertFalse(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));

        assertTrue(budget.tryReserve("resend", EmailBudget.Priority.ESSENTIAL));
    }

    /** #861: o Resend tem teto mensal além do diário (3.000/mês no plano free). */
    @Test
    void resendTemTetoMensalAlemDoDiario() {
        EmailBudget budget = budget(Map.of("resend", new EmailBudget.Limits(10, 3)));
        // Digest para em 80% também do teto mensal (2); o essencial usa a reserva.
        assertTrue(budget.tryReserve("resend", EmailBudget.Priority.NON_ESSENTIAL));
        assertTrue(budget.tryReserve("resend", EmailBudget.Priority.NON_ESSENTIAL));
        assertFalse(budget.tryReserve("resend", EmailBudget.Priority.NON_ESSENTIAL));
        assertTrue(budget.tryReserve("resend", EmailBudget.Priority.ESSENTIAL));
        assertFalse(budget.tryReserve("resend", EmailBudget.Priority.ESSENTIAL));
    }

    /** #861: envio recusado devolve a reserva — quem não enviou não gasta cota. */
    @Test
    void releaseDevolveAReserva() {
        EmailBudget budget = budget(Map.of("brevo", new EmailBudget.Limits(1, -1)));
        assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
        assertFalse(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));

        budget.release("brevo");

        assertTrue(budget.tryReserve("brevo", EmailBudget.Priority.ESSENTIAL));
    }

    /** #861: provedor sem teto configurado (SMTP, último degrau) nunca bloqueia. */
    @Test
    void provedorSemTetoNaoBloqueia() {
        EmailBudget budget = budget(Map.of("brevo", new EmailBudget.Limits(1, -1)));
        for (int i = 0; i < 100; i++) {
            assertTrue(budget.tryReserve("smtp", EmailBudget.Priority.ESSENTIAL));
        }
    }

    /** #861: virar o mês zera o contador mensal do Resend. */
    @Test
    void viradaDeMesZeraOContadorMensal() {
        MutableClock mutable = new MutableClock(Instant.parse("2026-12-31T15:00:00Z"));
        EmailBudget budget = new EmailBudget(Map.of("resend", new EmailBudget.Limits(10, 1)), mutable);
        assertTrue(budget.tryReserve("resend", EmailBudget.Priority.ESSENTIAL));
        assertFalse(budget.tryReserve("resend", EmailBudget.Priority.ESSENTIAL));

        mutable.set(Instant.parse("2027-01-01T15:00:00Z"));

        assertTrue(budget.tryReserve("resend", EmailBudget.Priority.ESSENTIAL));
    }

    private static final class MutableClock extends Clock {
        private Instant instant;

        private MutableClock(Instant instant) {
            this.instant = instant;
        }

        private void set(Instant instant) {
            this.instant = instant;
        }

        @Override
        public ZoneId getZone() {
            return ZONE;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return instant;
        }
    }
}
