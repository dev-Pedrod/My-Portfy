package com.myportfy.identity.application;

import com.myportfy.shared.domain.SessionExpiredException;
import com.myportfy.shared.infrastructure.config.AppProperties;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RefreshRequestGuardTest {

    private final RefreshRequestGuard guard = new RefreshRequestGuard(
            new AppProperties("http://localhost:8080", "https://front.example.com"));

    @Test
    void aceita_header_customizado_e_origem_do_front() {
        assertDoesNotThrow(() -> guard.assertAllowed("XMLHttpRequest", "https://front.example.com"));
        assertDoesNotThrow(() -> guard.assertAllowed("XMLHttpRequest", null));
    }

    @Test
    void rejeita_sem_header_customizado() {
        assertThrows(SessionExpiredException.class,
                () -> guard.assertAllowed(null, "https://front.example.com"));
    }

    @Test
    void rejeita_origem_estranha() {
        assertThrows(SessionExpiredException.class,
                () -> guard.assertAllowed("XMLHttpRequest", "https://evil.example.com"));
    }
}
