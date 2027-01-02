package com.myportfy.notification.application;

import java.sql.Timestamp;
import java.time.Instant;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo notification: só ele apaga dado da
 * tabela de notificações. Quem orquestra prazos é o módulo privacy.
 */
@Service
public class NotificationRetention {

    private final JdbcTemplate jdbc;

    public NotificationRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int purgeOlderThan(Instant cutoff) {
        return jdbc.update("delete from notifications where created_at < ?", Timestamp.from(cutoff));
    }

    public void deleteForUser(Long userId) {
        jdbc.update("delete from notifications where recipient_id = ? or actor_id = ?", userId, userId);
    }
}
