package com.myportfy.engagement.application;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo engagement: comentários e reações só
 * são apagados/anonimizados aqui, com contadores recalculados da
 * fonte. Prazos são do módulo privacy.
 *
 * <p>Também é a porta da reversão de engajamento na desativação
 * (#833) para o dado deste módulo: o {@code reaction_count} dos
 * comentários perde (e na reativação repõe) as reações da conta,
 * por contagem direta das linhas dela — quem chama é o listener
 * dos eventos de conta, na transação da desativação/reativação.</p>
 */
@Service
public class EngagementRetention {

    private final JdbcTemplate jdbc;

    public EngagementRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Comentário apagado sem respostas sai de vez; com respostas, fica lápide. */
    public int purgeDeletedCommentsOlderThan(Instant cutoff) {
        return jdbc.update(
                "delete from post_comments c"
                        + " where c.deleted_at is not null"
                        + " and c.deleted_at < ?"
                        + " and not exists (select 1 from post_comments r"
                        + " where r.parent_id = c.id)",
                Timestamp.from(cutoff));
    }

    public List<String> commentImageUrls(Long userId) {
        return jdbc.queryForList(
                "select image_url from post_comments where author_id = ? and image_url is not null",
                String.class,
                userId);
    }

    /** Comentários viram lápide sem conteúdo, fio íntegro. */
    public void anonymizeCommentsForUser(Long userId, Instant now) {
        jdbc.update(
                "update post_comments set content = '',"
                        + " image_url = null, edited_at = null,"
                        + " deleted_at = coalesce(deleted_at, ?)"
                        + " where author_id = ?",
                Timestamp.from(now),
                userId);
    }

    /** Reações do usuário saem e os contadores dos alvos são recalculados. */
    public void deleteReactionsForUser(Long userId) {
        List<Long> reactedPosts =
                jdbc.queryForList("select post_id from post_reactions where user_id = ?", Long.class, userId);
        List<Long> reactedComments =
                jdbc.queryForList("select comment_id from comment_reactions where user_id = ?", Long.class, userId);
        jdbc.update("delete from post_reactions where user_id = ?", userId);
        jdbc.update("delete from comment_reactions where user_id = ?", userId);
        for (Long postId : reactedPosts) {
            jdbc.update(
                    "update _post set reaction_count ="
                            + " (select count(*) from post_reactions"
                            + " where post_id = ?) where id = ?",
                    postId,
                    postId);
        }
        for (Long commentId : reactedComments) {
            jdbc.update(
                    "update post_comments"
                            + " set reaction_count ="
                            + " (select count(*) from comment_reactions"
                            + " where comment_id = ?) where id = ?",
                    commentId,
                    commentId);
        }
    }

    /**
     * Desativação (#833): o contador de cada comentário perde as
     * reações da conta — um update em conjunto, por contagem direta
     * das linhas dela, só em comentários de posts de outros (os
     * próprios somem com os posts na mesma transação).
     */
    public void reverseCommentReactionCounts(Long userId) {
        shiftCommentReactionCounts(userId, " - ");
    }

    /** Reativação (#833): repõe as reações da conta nos contadores, das linhas vigentes. */
    public void restoreCommentReactionCounts(Long userId) {
        shiftCommentReactionCounts(userId, " + ");
    }

    private void shiftCommentReactionCounts(Long userId, String op) {
        jdbc.update(
                "update post_comments c set reaction_count = reaction_count"
                        + op
                        + "(select count(*) from comment_reactions cr"
                        + " where cr.comment_id = c.id and cr.user_id = ?)"
                        + " where exists (select 1 from comment_reactions cr"
                        + " join _post p on p.id = c.post_id"
                        + " where cr.comment_id = c.id and cr.user_id = ? and p.user_id <> ?)",
                userId,
                userId,
                userId);
    }
}
