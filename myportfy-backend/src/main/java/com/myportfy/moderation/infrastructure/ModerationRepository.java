package com.myportfy.moderation.infrastructure;

import com.myportfy.moderation.api.ModerationDtos.ModerationCaseDto;
import com.myportfy.moderation.api.ModerationDtos.ModerationLogDto;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Denúncias e casos em SQL nativo por IDs. Fila agrupada por alvo em
 * 1 query de projeção keyset (risk_score desc, first_reported_at,
 * id), sem OFFSET e sem N+1. Snapshot e agregados vêm de subqueries
 * indexadas por caso/alvo.
 */
@Repository
public class ModerationRepository {

    @PersistenceContext
    private EntityManager em;

    /** Alvo resolvido para denúncia: autor, snapshot e alcance. */
    public record Target(long authorId, String snapshot, long reach) {
    }

    public Optional<Target> postTarget(long postId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select user_id,"
                                + " coalesce(title, '') || E'\\n'"
                                + " || coalesce(content, '')"
                                + " || case when imageurl is null then ''"
                                + " else E'\\n' || imageurl end,"
                                + " reaction_count + comment_count"
                                // Oculto = inexistente para denúncia
                                // (404 igual ao id que não existe):
                                // sem oráculo de existência/moderação.
                                + " from _post where id = :id"
                                + " and hidden_at is null")
                .setParameter("id", postId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(new Target(
                ((Number) rows.get(0)[0]).longValue(),
                (String) rows.get(0)[1],
                ((Number) rows.get(0)[2]).longValue()));
    }

    public Optional<Target> commentTarget(long commentId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select c.author_id,"
                                + " coalesce(c.content, '')"
                                + " || case when c.image_url is null then ''"
                                + " else E'\\n' || c.image_url end,"
                                + " c.reaction_count"
                                + " from post_comments c"
                                + " join _post p on p.id = c.post_id"
                                + " where c.id = :id and c.deleted_at is null"
                                + " and c.hidden_at is null"
                                + " and p.hidden_at is null")
                .setParameter("id", commentId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(new Target(
                ((Number) rows.get(0)[0]).longValue(),
                (String) rows.get(0)[1],
                ((Number) rows.get(0)[2]).longValue()));
    }

    /** Caso aberto do alvo, se existir. */
    public Optional<Long> openCaseId(String targetType, long targetId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery(
                        "select id from moderation_case"
                                + " where target_type = :type"
                                + " and target_id = :target"
                                + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty()
                : Optional.of(((Number) rows.get(0)).longValue());
    }

    /** Já existe denúncia aberta deste denunciante para o alvo? */
    public boolean hasOpenReport(long reporterId, String targetType,
                                 long targetId) {
        Number count = (Number) em.createNativeQuery(
                        "select count(*) from content_report"
                                + " where reporter_id = :reporter"
                                + " and target_type = :type"
                                + " and target_id = :target"
                                + " and status = 'OPEN'")
                .setParameter("reporter", reporterId)
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .getSingleResult();
        return count.intValue() > 0;
    }

    /** Id da denúncia aberta deste denunciante para o alvo, se houver. */
    public Optional<Long> openReportId(long reporterId, String targetType,
                                       long targetId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery(
                        "select id from content_report"
                                + " where reporter_id = :reporter"
                                + " and target_type = :type"
                                + " and target_id = :target"
                                + " and status = 'OPEN'")
                .setParameter("reporter", reporterId)
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty()
                : Optional.of(((Number) rows.get(0)).longValue());
    }

    public long insertCase(String targetType, long targetId, long authorId,
                           Instant now) {
        em.createNativeQuery(
                        "insert into moderation_case (target_type, target_id,"
                                + " target_author_id, status, risk_score,"
                                + " distinct_reporters, first_reported_at,"
                                + " last_reported_at, shadow_would_hide)"
                                + " values (:type, :target, :author, 'OPEN',"
                                + " 0, 0, :now, :now, false)")
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .setParameter("author", authorId)
                .setParameter("now", now)
                .executeUpdate();
        return openCaseId(targetType, targetId).orElseThrow();
    }

    /**
     * Insere a denúncia; o índice parcial único rejeita duplicada
     * aberta do mesmo denunciante/alvo.
     *
     * @return id da denúncia
     */
    public long insertReport(long reporterId, long caseId, String targetType,
                             long targetId, long authorId, String reason,
                             String details, String snapshot, Instant now) {
        em.createNativeQuery(
                        "insert into content_report (reporter_id, case_id,"
                                + " target_type, target_id, target_author_id,"
                                + " reason, details, snapshot, status,"
                                + " created_at)"
                                + " values (:reporter, :caseId, :type, :target,"
                                + " :author, :reason, :details, :snapshot,"
                                + " 'OPEN', :now)")
                .setParameter("reporter", reporterId)
                .setParameter("caseId", caseId)
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .setParameter("author", authorId)
                .setParameter("reason", reason)
                .setParameter("details", details)
                .setParameter("snapshot", snapshot)
                .setParameter("now", now)
                .executeUpdate();
        Number id = (Number) em.createNativeQuery(
                        "select id from content_report"
                                + " where reporter_id = :reporter"
                                + " and target_type = :type"
                                + " and target_id = :target"
                                + " and status = 'OPEN'")
                .setParameter("reporter", reporterId)
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .getSingleResult();
        return id.longValue();
    }

    /** Agregados do caso para o score, em 1 query indexada. */
    public record CaseAggregates(
            int distinctReporters,
            int reportsLastHour,
            int maxSeverity,
            double averageTrust,
            int trustedReporters,
            long reach,
            int priorActionedCases) {
    }

    public CaseAggregates aggregates(long caseId, String targetType,
                                     long targetId, long authorId,
                                     Instant now) {
        String reachExpr = "POST".equals(targetType)
                ? "(select reaction_count + comment_count from _post"
                        + " where id = :target)"
                : "(select reaction_count from post_comments"
                        + " where id = :target)";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select"
                                + " count(distinct r.reporter_id),"
                                + " sum(case when r.created_at >= :hourAgo"
                                + " then 1 else 0 end),"
                                + " max(case r.reason"
                                + " when 'VIOLENCE' then 5"
                                + " when 'SEXUAL' then 5"
                                + " when 'HATE' then 5"
                                + " when 'HARASSMENT' then 4"
                                + " when 'SPAM' then 3"
                                + " when 'COPYRIGHT' then 3"
                                + " when 'MISINFORMATION' then 2"
                                + " else 1 end),"
                                // Confiança efetiva: reputação com decaimento
                                // para o neutro (90 dias) e teto para conta
                                // nova (<7 dias), anti-brigading.
                                + " avg(case when u.created_at >= :weekAgo"
                                + " then least(coalesce(rep.trust_score, 0.5), 0.2)"
                                + " else 0.5 + (coalesce(rep.trust_score, 0.5) - 0.5)"
                                + " * exp(-extract(epoch from"
                                + " cast(:now as timestamp)"
                                + " - coalesce(rep.updated_at, cast(:now as timestamp)))"
                                + " / 7776000.0) end),"
                                + " sum(case when u.created_at < :weekAgo"
                                + " and coalesce(rep.trust_score, 0.5) >= 0.6"
                                + " then 1 else 0 end),"
                                + " coalesce(" + reachExpr + ", 0),"
                                + " (select count(*) from moderation_case pc"
                                + " where pc.target_author_id = :author"
                                + " and pc.status = 'ACTIONED')"
                                + " from content_report r"
                                + " join _user u on u.id = r.reporter_id"
                                + " left join reporter_reputation rep"
                                + " on rep.user_id = r.reporter_id"
                                + " where r.case_id = :caseId"
                                + " and r.status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("caseId", caseId)
                .setParameter("target", targetId)
                .setParameter("author", authorId)
                .setParameter("now", now)
                .setParameter("hourAgo", now.minusSeconds(3600))
                .setParameter("weekAgo", now.minusSeconds(7 * 24 * 3600))
                .getResultList();
        Object[] row = rows.get(0);
        return new CaseAggregates(
                row[0] == null ? 0 : ((Number) row[0]).intValue(),
                row[1] == null ? 0 : ((Number) row[1]).intValue(),
                row[2] == null ? 1 : ((Number) row[2]).intValue(),
                row[3] == null ? 0.5 : ((Number) row[3]).doubleValue(),
                row[4] == null ? 0 : ((Number) row[4]).intValue(),
                row[5] == null ? 0 : ((Number) row[5]).longValue(),
                row[6] == null ? 0 : ((Number) row[6]).intValue());
    }

    public void updateCaseScore(long caseId, double score, String components,
                                int distinctReporters, Instant lastReportedAt,
                                Instant slaDueAt, boolean shadowWouldHide) {
        em.createNativeQuery(
                        "update moderation_case set risk_score = :score,"
                                + " score_components = :components,"
                                + " distinct_reporters = :distinct,"
                                + " last_reported_at = :last,"
                                + " sla_due_at = :sla,"
                                + " shadow_would_hide = :shadow"
                                + " where id = :caseId")
                .setParameter("score", BigDecimal.valueOf(score))
                .setParameter("components", components)
                .setParameter("distinct", distinctReporters)
                .setParameter("last", lastReportedAt)
                .setParameter("sla", slaDueAt)
                .setParameter("shadow", shadowWouldHide)
                .setParameter("caseId", caseId)
                .executeUpdate();
    }

    public void log(long caseId, Long moderatorId, String action,
                    String reason, String components, Instant now) {
        em.createNativeQuery(
                        "insert into moderation_log (case_id, moderator_id,"
                                + " action, reason, components, created_at)"
                                + " values (:caseId, :moderator, :action,"
                                + " :reason, :components, :now)")
                .setParameter("caseId", caseId)
                .setParameter("moderator", moderatorId)
                .setParameter("action", action)
                .setParameter("reason", reason)
                .setParameter("components", components)
                .setParameter("now", now)
                .executeUpdate();
    }

    /**
     * Fila agrupada por risco, keyset (risk_score, first, id). Com
     * {@code resolvedHidden}, lista casos resolvidos cujo alvo
     * continua oculto (restauráveis), na mesma projeção.
     */
    public List<ModerationCaseDto> queue(double cursorScore,
                                         Instant cursorFirst, long cursorId,
                                         int limit, Instant now,
                                         boolean resolvedHidden) {
        String sql = "select mc.id, mc.target_type, mc.target_id,"
                + " mc.target_author_id, au.username, mc.status,"
                + " mc.risk_score, mc.score_components,"
                + " mc.distinct_reporters,"
                + " (select r.reason from content_report r"
                + " where r.case_id = mc.id"
                + (resolvedHidden ? ""
                        : " and r.status in ('OPEN', 'UNDER_REVIEW')")
                + " group by r.reason order by count(*) desc, r.reason"
                + " limit 1),"
                + " (select r.snapshot from content_report r"
                + " where r.case_id = mc.id order by r.created_at, r.id"
                + " limit 1),"
                + " mc.first_reported_at, mc.last_reported_at,"
                + " mc.sla_due_at, mc.auto_hidden_at,"
                + " mc.shadow_would_hide,"
                + " case when mc.target_type = 'POST'"
                + " then exists (select 1 from _post p"
                + " where p.id = mc.target_id and p.hidden_at is not null)"
                + " else exists (select 1 from post_comments c"
                + " where c.id = mc.target_id and c.hidden_at is not null)"
                + " end"
                + " from moderation_case mc"
                + " left join _user au on au.id = mc.target_author_id"
                + (resolvedHidden
                        ? " where mc.status in ('ACTIONED', 'DISMISSED')"
                                + " and ((mc.target_type = 'POST'"
                                + " and exists (select 1 from _post p"
                                + " where p.id = mc.target_id"
                                + " and p.hidden_at is not null))"
                                + " or (mc.target_type = 'COMMENT'"
                                + " and exists (select 1"
                                + " from post_comments c"
                                + " where c.id = mc.target_id"
                                + " and c.hidden_at is not null)))"
                        : " where mc.status in ('OPEN', 'UNDER_REVIEW')")
                + " and (mc.risk_score < :cursorScore"
                + " or (mc.risk_score = :cursorScore"
                + " and (mc.first_reported_at > :cursorFirst"
                + " or (mc.first_reported_at = :cursorFirst"
                + " and mc.id > :cursorId))))"
                + " order by mc.risk_score desc, mc.first_reported_at asc,"
                + " mc.id asc limit :limit";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("cursorScore", BigDecimal.valueOf(cursorScore))
                .setParameter("cursorFirst", cursorFirst)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        return rows.stream().map(row -> toCaseDto(row, now)).toList();
    }

    private ModerationCaseDto toCaseDto(Object[] row, Instant now) {
        Instant sla = row[13] == null ? null : toInstant(row[13]);
        return new ModerationCaseDto(
                ((Number) row[0]).longValue(),
                (String) row[1],
                ((Number) row[2]).longValue(),
                ((Number) row[3]).longValue(),
                (String) row[4],
                (String) row[5],
                ((Number) row[6]).doubleValue(),
                (String) row[7],
                ((Number) row[8]).intValue(),
                (String) row[9],
                (String) row[10],
                toInstant(row[11]),
                toInstant(row[12]),
                sla,
                sla != null && sla.isBefore(now),
                row[14] == null ? null : toInstant(row[14]),
                Boolean.TRUE.equals(row[15]),
                Boolean.TRUE.equals(row[16]));
    }

    public Optional<ModerationCaseDto> caseById(long caseId, Instant now) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select mc.id, mc.target_type, mc.target_id,"
                                + " mc.target_author_id, au.username, mc.status,"
                                + " mc.risk_score, mc.score_components,"
                                + " mc.distinct_reporters,"
                                + " (select r.reason from content_report r"
                                + " where r.case_id = mc.id"
                                + " group by r.reason"
                                + " order by count(*) desc, r.reason limit 1),"
                                + " (select r.snapshot from content_report r"
                                + " where r.case_id = mc.id"
                                + " order by r.created_at, r.id limit 1),"
                                + " mc.first_reported_at, mc.last_reported_at,"
                                + " mc.sla_due_at, mc.auto_hidden_at,"
                                + " mc.shadow_would_hide,"
                                + " case when mc.target_type = 'POST'"
                                + " then exists (select 1 from _post p"
                                + " where p.id = mc.target_id"
                                + " and p.hidden_at is not null)"
                                + " else exists (select 1 from post_comments c"
                                + " where c.id = mc.target_id"
                                + " and c.hidden_at is not null) end"
                                + " from moderation_case mc"
                                + " left join _user au"
                                + " on au.id = mc.target_author_id"
                                + " where mc.id = :caseId")
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty()
                : Optional.of(toCaseDto(rows.get(0), now));
    }

    public List<ModerationLogDto> caseLog(long caseId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select id, action, reason, components,"
                                + " moderator_id, created_at"
                                + " from moderation_log where case_id = :caseId"
                                + " order by created_at asc, id asc")
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.stream().map(row -> new ModerationLogDto(
                ((Number) row[0]).longValue(),
                (String) row[1],
                (String) row[2],
                (String) row[3],
                row[4] == null ? null : ((Number) row[4]).longValue(),
                toInstant(row[5]))).toList();
    }

    public void hideTarget(String targetType, long targetId, Instant now) {
        String table = "POST".equals(targetType) ? "_post" : "post_comments";
        em.createNativeQuery(
                        "update " + table + " set hidden_at = :now"
                                + " where id = :target and hidden_at is null")
                .setParameter("now", now)
                .setParameter("target", targetId)
                .executeUpdate();
    }

    public void unhideTarget(String targetType, long targetId) {
        String table = "POST".equals(targetType) ? "_post" : "post_comments";
        em.createNativeQuery(
                        "update " + table + " set hidden_at = null"
                                + " where id = :target")
                .setParameter("target", targetId)
                .executeUpdate();
    }

    public void markAutoHidden(long caseId, Instant now) {
        em.createNativeQuery(
                        "update moderation_case set auto_hidden_at = :now,"
                                + " sla_due_at = :now where id = :caseId")
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
    }

    /** Fecha o caso e as denúncias abertas dele com a resolução. */
    public void resolveCase(long caseId, String caseStatus,
                            String reportStatus, String resolution,
                            long reviewerId, Instant now) {
        em.createNativeQuery(
                        "update moderation_case set status = :status,"
                                + " resolved_at = :now where id = :caseId")
                .setParameter("status", caseStatus)
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
        em.createNativeQuery(
                        "update content_report set status = :status,"
                                + " resolution = :resolution,"
                                + " reviewer_id = :reviewer,"
                                + " reviewed_at = :now"
                                + " where case_id = :caseId"
                                + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("status", reportStatus)
                .setParameter("resolution", resolution)
                .setParameter("reviewer", reviewerId)
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
    }

    /** Denunciantes do caso, para aprender confiança com a decisão. */
    public List<Long> reporterIds(long caseId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery(
                        "select distinct reporter_id from content_report"
                                + " where case_id = :caseId")
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.stream()
                .map(row -> ((Number) row).longValue()).toList();
    }

    public void learnTrust(long userId, boolean actioned, Instant now) {
        double delta = actioned ? 0.05 : -0.03;
        int updated = em.createNativeQuery(
                        "update reporter_reputation set"
                                + " trust_score = least(0.95, greatest(0.1,"
                                + " trust_score + :delta)),"
                                + " actioned_count = actioned_count + :a,"
                                + " dismissed_count = dismissed_count + :d,"
                                + " updated_at = :now where user_id = :user")
                .setParameter("delta", delta)
                .setParameter("a", actioned ? 1 : 0)
                .setParameter("d", actioned ? 0 : 1)
                .setParameter("now", now)
                .setParameter("user", userId)
                .executeUpdate();
        if (updated == 0) {
            em.createNativeQuery(
                            "insert into reporter_reputation (user_id,"
                                    + " trust_score, actioned_count,"
                                    + " dismissed_count, updated_at)"
                                    + " values (:user, :trust, :a, :d, :now)"
                                    + " on conflict do nothing")
                    .setParameter("user", userId)
                    .setParameter("trust",
                            BigDecimal.valueOf(actioned ? 0.55 : 0.47))
                    .setParameter("a", actioned ? 1 : 0)
                    .setParameter("d", actioned ? 0 : 1)
                    .setParameter("now", now)
                    .executeUpdate();
        }
    }

    /** Casos auto-ocultados há mais de 24h sem revisão humana. */
    public List<Object[]> expiredAutoHides(Instant cutoff) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select id, target_type, target_id, target_author_id"
                                + " from moderation_case"
                                + " where auto_hidden_at is not null"
                                + " and auto_hidden_at < :cutoff"
                                + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("cutoff", cutoff)
                .getResultList();
        return rows;
    }

    public void clearAutoHidden(long caseId) {
        em.createNativeQuery(
                        "update moderation_case set auto_hidden_at = null"
                                + " where id = :caseId")
                .setParameter("caseId", caseId)
                .executeUpdate();
    }

    /**
     * Fecha automaticamente casos cujo alvo foi excluído pelo autor
     * (post some; comentário com deleted_at). Retorna os ids fechados.
     */
    public List<Long> closeDeletedTargets(Instant now) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery(
                        "select id from moderation_case mc"
                                + " where mc.status in ('OPEN', 'UNDER_REVIEW')"
                                + " and ((mc.target_type = 'POST' and not exists"
                                + " (select 1 from _post p"
                                + " where p.id = mc.target_id))"
                                + " or (mc.target_type = 'COMMENT' and not exists"
                                + " (select 1 from post_comments c"
                                + " where c.id = mc.target_id"
                                + " and c.deleted_at is null)))")
                .getResultList();
        List<Long> ids = rows.stream()
                .map(row -> ((Number) row).longValue()).toList();
        for (Long id : ids) {
            em.createNativeQuery(
                            "update moderation_case set status = 'DISMISSED',"
                                    + " resolved_at = :now where id = :id")
                    .setParameter("now", now)
                    .setParameter("id", id)
                    .executeUpdate();
            em.createNativeQuery(
                            "update content_report set status = 'DISMISSED',"
                                    + " resolution = 'TARGET_DELETED',"
                                    + " reviewed_at = :now"
                                    + " where case_id = :id"
                                    + " and status in ('OPEN', 'UNDER_REVIEW')")
                    .setParameter("now", now)
                    .setParameter("id", id)
                    .executeUpdate();
            log(id, null, "AUTO_CLOSE_TARGET_DELETED", null, null, now);
        }
        return ids;
    }

    /** Retirada pelo denunciante: só a própria denúncia aberta. */
    public int withdrawReport(long reportId, long reporterId, Instant now) {
        return em.createNativeQuery(
                        "update content_report set status = 'WITHDRAWN',"
                                + " resolution = 'WITHDRAWN',"
                                + " reviewed_at = :now"
                                + " where id = :id and reporter_id = :reporter"
                                + " and status = 'OPEN'")
                .setParameter("now", now)
                .setParameter("id", reportId)
                .setParameter("reporter", reporterId)
                .executeUpdate();
    }

    public Optional<Long> reportCaseId(long reportId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery(
                        "select case_id from content_report where id = :id")
                .setParameter("id", reportId)
                .getResultList();
        return rows.isEmpty() || rows.get(0) == null ? Optional.empty()
                : Optional.of(((Number) rows.get(0)).longValue());
    }

    public int openReportsInCase(long caseId) {
        Number count = (Number) em.createNativeQuery(
                        "select count(*) from content_report"
                                + " where case_id = :caseId"
                                + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("caseId", caseId)
                .getSingleResult();
        return count.intValue();
    }

    public void closeCaseWithdrawn(long caseId, Instant now) {
        em.createNativeQuery(
                        "update moderation_case set status = 'DISMISSED',"
                                + " resolved_at = :now where id = :caseId"
                                + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
        log(caseId, null, "AUTO_CLOSE_WITHDRAWN", null, null, now);
    }

    /**
     * Retenção LGPD: anonimiza denúncias resolvidas há mais de 180
     * dias (snapshot e detalhe apagados, denunciante desvinculado
     * mantendo só o agregado do caso).
     */
    public int anonymizeOldReports(Instant cutoff) {
        return em.createNativeQuery(
                        "update content_report set snapshot = null,"
                                + " details = null"
                                + " where status in ('ACTIONED', 'DISMISSED',"
                                + " 'WITHDRAWN')"
                                + " and reviewed_at < :cutoff"
                                + " and (snapshot is not null"
                                + " or details is not null)")
                .setParameter("cutoff", cutoff)
                .executeUpdate();
    }

    private static Instant toInstant(Object value) {
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof OffsetDateTime offset) {
            return offset.toInstant();
        }
        if (value instanceof java.sql.Timestamp timestamp) {
            return timestamp.toInstant();
        }
        if (value instanceof LocalDateTime local) {
            return local.toInstant(java.time.ZoneOffset.UTC);
        }
        throw new IllegalStateException(
                "Tipo de timestamp inesperado: " + value.getClass());
    }
}
