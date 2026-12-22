package com.myportfy.identity.application;

import com.myportfy.media.application.ImageCleanupService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Retenção LGPD (docs/data-retention.md): expurgo periódico do que
 * passou do prazo, sem reter o dado eliminado no log — só contagens.
 *
 * <p>Conta excluída tem 30 dias de graça para reativação; depois é
 * anonimizada (id preservado para integridade referencial de
 * comentários/reações de terceiros) e portfólio, sessões, relações
 * e imagens são removidos. Notificações/atividades vivem 180 dias,
 * tokens de confirmação 30 dias após expirar/confirmar e comentário
 * apagado sem respostas é removido de vez após 30 dias.
 */
@Service
@Slf4j
public class DataRetentionService {

    static final Duration DISABLED_GRACE = Duration.ofDays(30);
    static final Duration NOTIFICATION_RETENTION = Duration.ofDays(180);
    static final Duration TOKEN_RETENTION = Duration.ofDays(30);
    static final Duration DELETED_COMMENT_RETENTION = Duration.ofDays(30);

    private final JdbcTemplate jdbc;
    private final ImageCleanupService imageCleanup;

    public DataRetentionService(JdbcTemplate jdbc,
                                ImageCleanupService imageCleanup) {
        this.jdbc = jdbc;
        this.imageCleanup = imageCleanup;
    }

    public record PurgeResult(int anonymizedUsers, int notifications,
                              int activities, int tokens,
                              int deletedComments) {
    }

    @Transactional
    public PurgeResult purge(Instant now) {
        int notifications = jdbc.update(
                "delete from notifications where created_at < ?",
                Timestamp.from(now.minus(NOTIFICATION_RETENTION)));
        int activities = jdbc.update(
                "delete from user_activity where created_at < ?",
                Timestamp.from(now.minus(NOTIFICATION_RETENTION)));
        int tokens = jdbc.update(
                "delete from _confirmation_token"
                        + " where expires_at < ?"
                        + " or (confirmed_at is not null"
                        + " and confirmed_at < ?)",
                Timestamp.from(now.minus(TOKEN_RETENTION)),
                Timestamp.from(now.minus(TOKEN_RETENTION)));
        int deletedComments = jdbc.update(
                "delete from post_comments c"
                        + " where c.deleted_at is not null"
                        + " and c.deleted_at < ?"
                        + " and not exists (select 1 from post_comments r"
                        + " where r.parent_id = c.id)",
                Timestamp.from(now.minus(DELETED_COMMENT_RETENTION)));
        int anonymized = anonymizeDisabledUsers(now);
        PurgeResult result = new PurgeResult(anonymized, notifications,
                activities, tokens, deletedComments);
        if (anonymized + notifications + activities + tokens
                + deletedComments > 0) {
            log.info("Data retention purge: {}", result);
        }
        return result;
    }

    private int anonymizeDisabledUsers(Instant now) {
        List<Long> ids = jdbc.queryForList(
                "select id from _user where disabled_at is not null"
                        + " and disabled_at < ?"
                        + " and username not like 'deleted-%'",
                Long.class, Timestamp.from(now.minus(DISABLED_GRACE)));
        for (Long id : ids) {
            List<String> images = new ArrayList<>();
            images.addAll(jdbc.queryForList(
                    "select profile_pictureurl from _user"
                            + " where id = ?"
                            + " and profile_pictureurl is not null",
                    String.class, id));
            images.addAll(jdbc.queryForList(
                    "select photo_url from _template where owner_id = ?"
                            + " and photo_url is not null",
                    String.class, id));
            images.addAll(jdbc.queryForList(
                    "select pf_logo_image_url from _template"
                            + " where owner_id = ?"
                            + " and pf_logo_image_url is not null",
                    String.class, id));
            images.addAll(jdbc.queryForList(
                    "select imageurl from _post where user_id = ?"
                            + " and imageurl is not null",
                    String.class, id));
            images.addAll(jdbc.queryForList(
                    "select image_url from post_comments"
                            + " where author_id = ?"
                            + " and image_url is not null",
                    String.class, id));
            images.addAll(jdbc.queryForList(
                    "select i.image_url from _portfolio_section_items i"
                            + " join _portfolio_section s"
                            + " on s.id = i.section_id"
                            + " join _template t on t.id = s.template_id"
                            + " where t.owner_id = ?"
                            + " and i.image_url is not null",
                    String.class, id));

            jdbc.update("delete from _portfolio_section_items"
                    + " where section_id in (select s.id"
                    + " from _portfolio_section s"
                    + " join _template t on t.id = s.template_id"
                    + " where t.owner_id = ?)", id);
            jdbc.update("delete from _portfolio_section"
                    + " where template_id in (select id from _template"
                    + " where owner_id = ?)", id);
            jdbc.update("delete from _template_sections"
                    + " where _template_id in (select id from _template"
                    + " where owner_id = ?)", id);
            jdbc.update("delete from _template where owner_id = ?", id);
            jdbc.update("delete from _portfolio_preset"
                    + " where owner_id = ?", id);
            // Posts ficam com autoria anonimizada, sem imagem;
            // comentários viram lápide sem conteúdo, fio íntegro.
            jdbc.update("update _post set imageurl = null"
                    + " where user_id = ?", id);
            jdbc.update("update post_comments set content = '',"
                    + " image_url = null, edited_at = null,"
                    + " deleted_at = coalesce(deleted_at, ?)"
                    + " where author_id = ?",
                    Timestamp.from(now), id);
            // Reações do usuário saem e os contadores dos alvos
            // de terceiros são recalculados da fonte.
            List<Long> reactedPosts = jdbc.queryForList(
                    "select post_id from post_reactions"
                            + " where user_id = ?", Long.class, id);
            List<Long> reactedComments = jdbc.queryForList(
                    "select comment_id from comment_reactions"
                            + " where user_id = ?", Long.class, id);
            jdbc.update("delete from post_reactions"
                    + " where user_id = ?", id);
            jdbc.update("delete from comment_reactions"
                    + " where user_id = ?", id);
            for (Long postId : reactedPosts) {
                jdbc.update("update _post set reaction_count ="
                        + " (select count(*) from post_reactions"
                        + " where post_id = ?) where id = ?",
                        postId, postId);
            }
            for (Long commentId : reactedComments) {
                jdbc.update("update post_comments"
                        + " set reaction_count ="
                        + " (select count(*) from comment_reactions"
                        + " where comment_id = ?) where id = ?",
                        commentId, commentId);
            }
            jdbc.update("delete from reporter_reputation"
                    + " where user_id = ?", id);
            jdbc.update("delete from refresh_token where user_id = ?", id);
            jdbc.update("delete from _confirmation_token"
                    + " where _user_id = ?", id);
            jdbc.update("delete from _user_roles where _user_id = ?", id);
            jdbc.update("delete from user_follow"
                    + " where follower_id = ? or following_id = ?", id, id);
            jdbc.update("delete from user_block"
                    + " where blocker_id = ? or blocked_id = ?", id, id);
            jdbc.update("delete from user_mute"
                    + " where muter_id = ? or muted_id = ?", id, id);
            jdbc.update("delete from post_favorite where user_id = ?", id);
            jdbc.update("delete from user_activity"
                    + " where actor_id = ? or target_user_id = ?", id, id);
            jdbc.update("delete from notifications"
                    + " where recipient_id = ? or actor_id = ?", id, id);
            jdbc.update("update _user set username = ?, email = ?,"
                            + " full_name = 'Usuário excluído',"
                            + " birth_date = null, gender = null,"
                            + " password = '!', profile_pictureurl = null,"
                            + " is_email_enabled = false"
                            + " where id = ?",
                    "deleted-" + id, "deleted-" + id + "@invalid.local", id);
            // Imagens só saem do provedor após o commit e se nenhum
            // outro registro referenciar o mesmo asset.
            imageCleanup.deleteIfUnreferenced(images);
        }
        return ids.size();
    }
}
