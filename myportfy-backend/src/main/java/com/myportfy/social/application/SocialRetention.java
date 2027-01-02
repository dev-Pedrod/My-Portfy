package com.myportfy.social.application;

import java.sql.Timestamp;
import java.time.Instant;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo social: atividades, seguir, bloquear e
 * silenciar só são apagados aqui. Prazos são do módulo privacy.
 */
@Service
public class SocialRetention {

    private final JdbcTemplate jdbc;

    public SocialRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int purgeActivityOlderThan(Instant cutoff) {
        return jdbc.update("delete from user_activity where created_at < ?", Timestamp.from(cutoff));
    }

    public void deleteRelationsForUser(Long userId) {
        jdbc.update("delete from user_follow where follower_id = ? or following_id = ?", userId, userId);
        jdbc.update("delete from user_block where blocker_id = ? or blocked_id = ?", userId, userId);
        jdbc.update("delete from user_mute where muter_id = ? or muted_id = ?", userId, userId);
    }

    public void deleteActivityForUser(Long userId) {
        jdbc.update("delete from user_activity where actor_id = ? or target_user_id = ?", userId, userId);
    }
}
