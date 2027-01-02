package com.myportfy.account.application;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo account: conta, papéis e tokens de
 * confirmação só são apagados/anonimizados aqui. Prazos são do
 * módulo privacy.
 */
@Service
public class AccountRetention {

    private final JdbcTemplate jdbc;

    public AccountRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int purgeConfirmationTokensOlderThan(Instant cutoff) {
        return jdbc.update(
                "delete from _confirmation_token"
                        + " where expires_at < ?"
                        + " or (confirmed_at is not null"
                        + " and confirmed_at < ?)",
                Timestamp.from(cutoff),
                Timestamp.from(cutoff));
    }

    /** Contas desativadas além da janela de graça, ainda não anonimizadas. */
    public List<Long> disabledUserIdsBefore(Instant cutoff) {
        return jdbc.queryForList(
                "select id from _user where disabled_at is not null"
                        + " and disabled_at < ?"
                        + " and username not like 'deleted-%'",
                Long.class, Timestamp.from(cutoff));
    }

    public List<String> profileImageUrls(Long userId) {
        return jdbc.queryForList(
                "select profile_pictureurl from _user where id = ? and profile_pictureurl is not null",
                String.class,
                userId);
    }

    public void deleteConfirmationTokensForUser(Long userId) {
        jdbc.update("delete from _confirmation_token where _user_id = ?", userId);
    }

    public void deleteRolesForUser(Long userId) {
        jdbc.update("delete from _user_roles where _user_id = ?", userId);
    }

    /** Id preservado para integridade referencial; dado pessoal sai. */
    public void anonymizeUser(Long userId) {
        jdbc.update(
                "update _user set username = ?, email = ?,"
                        + " full_name = 'Usuário excluído',"
                        + " birth_date = null, gender = null,"
                        + " password = '!', profile_pictureurl = null,"
                        + " is_email_enabled = false"
                        + " where id = ?",
                "deleted-" + userId,
                "deleted-" + userId + "@invalid.local",
                userId);
    }
}
