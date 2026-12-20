package com.myportfy.media.application;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EmailBudgetTest {
    private final Clock clock = Clock.fixed(
            Instant.parse("2026-12-20T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));

    @Test
    void digestParaNos80PorCentoEEssencialUsaAReserva() {
        EmailBudget budget = new EmailBudget(10, clock);
        for (int i = 0; i < 8; i++) {
            assertTrue(budget.tryReserve(EmailBudget.Priority.NON_ESSENTIAL));
        }
        assertFalse(budget.tryReserve(EmailBudget.Priority.NON_ESSENTIAL));
        assertTrue(budget.tryReserve(EmailBudget.Priority.ESSENTIAL));
        assertTrue(budget.tryReserve(EmailBudget.Priority.ESSENTIAL));
        assertFalse(budget.tryReserve(EmailBudget.Priority.ESSENTIAL));
    }
}
