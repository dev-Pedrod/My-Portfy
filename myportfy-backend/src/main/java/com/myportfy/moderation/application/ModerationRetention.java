package com.myportfy.moderation.application;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo moderation: reputação de denunciante
 * só é apagada aqui. Prazos são do módulo privacy.
 */
@Service
public class ModerationRetention {

    private final JdbcTemplate jdbc;

    public ModerationRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void deleteReputationForUser(Long userId) {
        jdbc.update("delete from reporter_reputation where user_id = ?", userId);
    }
}
