package com.myportfy.authentication.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;

/**
 * Janela efêmera do desafio progressivo do login (#880): o
 * limiar liga a exigência, o sucesso zera e a janela expirada
 * volta ao normal — sem persistir nada.
 */
class LoginFailureTrackerTest {

    @Test
    void limiarLigaAExigenciaESucessoZera() {
        LoginFailureTracker tracker = new LoginFailureTracker(3, Duration.ofMinutes(15));

        tracker.recordFailure("maria@example.com", "203.0.113.7");
        tracker.recordFailure("maria@example.com", "203.0.113.7");
        assertThat(tracker.challengeRequired("maria@example.com", "203.0.113.7"))
                .isFalse();

        tracker.recordFailure("maria@example.com", "203.0.113.7");
        assertThat(tracker.challengeRequired("maria@example.com", "203.0.113.7"))
                .isTrue();
        // Par diferente (outro IP ou outro identificador) não herda a contagem.
        assertThat(tracker.challengeRequired("maria@example.com", "198.51.100.9"))
                .isFalse();
        assertThat(tracker.challengeRequired("joao@example.com", "203.0.113.7")).isFalse();

        tracker.clear("maria@example.com", "203.0.113.7");
        assertThat(tracker.challengeRequired("maria@example.com", "203.0.113.7"))
                .isFalse();
    }

    @Test
    void janelaExpiradaVoltaAoNormal() throws InterruptedException {
        LoginFailureTracker tracker = new LoginFailureTracker(2, Duration.ofMillis(60));

        tracker.recordFailure("maria@example.com", "203.0.113.7");
        tracker.recordFailure("maria@example.com", "203.0.113.7");
        assertThat(tracker.challengeRequired("maria@example.com", "203.0.113.7"))
                .isTrue();

        Thread.sleep(150);
        assertThat(tracker.challengeRequired("maria@example.com", "203.0.113.7"))
                .isFalse();
    }

    @Test
    void identificadorIgnoraCaixaEEspacos() {
        LoginFailureTracker tracker = new LoginFailureTracker(1, Duration.ofMinutes(15));

        tracker.recordFailure("  Maria@Example.com ", "203.0.113.7");
        assertThat(tracker.challengeRequired("maria@example.com", "203.0.113.7"))
                .isTrue();
    }
}
