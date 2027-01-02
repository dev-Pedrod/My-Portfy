package com.myportfy.authentication.application;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.myportfy.platform.infrastructure.config.AppProperties;
import com.myportfy.shared.domain.SessionExpiredException;
import org.junit.jupiter.api.Test;

class RefreshRequestGuardTest {

    private final RefreshRequestGuard guard = new RefreshRequestGuard(new AppProperties("https://front.example.com"));

    @Test
    void aceita_header_customizado_e_origem_do_front() {
        assertDoesNotThrow(() -> guard.assertAllowed("XMLHttpRequest", "https://front.example.com"));
        assertDoesNotThrow(() -> guard.assertAllowed("XMLHttpRequest", null));
    }

    @Test
    void rejeita_sem_header_customizado() {
        assertThrows(SessionExpiredException.class, () -> guard.assertAllowed(null, "https://front.example.com"));
    }

    @Test
    void rejeita_origem_estranha() {
        assertThrows(
                SessionExpiredException.class, () -> guard.assertAllowed("XMLHttpRequest", "https://evil.example.com"));
    }
}
