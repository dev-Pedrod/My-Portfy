package com.myportfy.authentication.application;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo authentication: sessões (refresh
 * token) só são apagadas aqui. Prazos são do módulo privacy.
 */
@Service
public class AuthenticationRetention {

    private final JdbcTemplate jdbc;

    public AuthenticationRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void deleteRefreshTokensForUser(Long userId) {
        jdbc.update("delete from refresh_token where user_id = ?", userId);
    }
}
