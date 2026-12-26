package com.myportfy.moderation.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Repository;

/** Agregados do caso, score, log, ocultação e confiança do denunciante. */
@Repository
public class ModerationScoreQueries {

    @PersistenceContext
    private EntityManager em;

    public record CaseAggregates(
            int distinctReporters,
            int reportsLastHour,
            int maxSeverity,
            double averageTrust,
            int trustedReporters,
            long reach,
            int priorActionedCases) {}

    public CaseAggregates aggregates(long caseId, String targetType, long targetId, long authorId, Instant now) {
        String reachExpr = "POST".equals(targetType)
                ? "(select reaction_count + comment_count from _post" + " where id = :target)"
                : "(select reaction_count from post_comments" + " where id = :target)";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select"
                                + " count(distinct r.reporter_id) as distinct_reporters,"
                                + " sum(case when r.created_at >= :hourAgo"
                                + " then 1 else 0 end) as reports_last_hour,"
                                + " max(case r.reason"
                                + " when 'VIOLENCE' then 5"
                                + " when 'SEXUAL' then 5"
                                + " when 'HATE' then 5"
                                + " when 'HARASSMENT' then 4"
                                + " when 'SPAM' then 3"
                                + " when 'COPYRIGHT' then 3"
                                + " when 'MISINFORMATION' then 2"
                                + " else 1 end) as max_severity,"
                                // Confiança efetiva: reputação com decaimento
                                // para o neutro (90 dias) e teto para conta
                                // nova (<7 dias), anti-brigading.
                                + " avg(case when u.created_at >= :weekAgo"
                                + " then least(coalesce(rep.trust_score, 0.5), 0.2)"
                                + " else 0.5 + (coalesce(rep.trust_score, 0.5) - 0.5)"
                                + " * exp(-extract(epoch from"
                                + " cast(:now as timestamp)"
                                + " - coalesce(rep.updated_at, cast(:now as timestamp)))"
                                + " / 7776000.0) end) as average_trust,"
                                + " sum(case when u.created_at < :weekAgo"
                                + " and coalesce(rep.trust_score, 0.5) >= 0.6"
                                + " then 1 else 0 end) as trusted_reporters,"
                                + " coalesce(" + reachExpr + ", 0) as reach,"
                                + " (select count(*) from moderation_case pc"
                                + " where pc.target_author_id = :author"
                                + " and pc.status = 'ACTIONED') as prior_actioned_cases"
                                + " from content_report r"
                                + " join _user u on u.id = r.reporter_id"
                                + " left join reporter_reputation rep"
                                + " on rep.user_id = r.reporter_id"
                                + " where r.case_id = :caseId"
                                + " and r.status in ('OPEN', 'UNDER_REVIEW')",
                        Tuple.class)
                .setParameter("caseId", caseId)
                .setParameter("target", targetId)
                .setParameter("author", authorId)
                .setParameter("now", now)
                .setParameter("hourAgo", now.minusSeconds(3600))
                .setParameter("weekAgo", now.minusSeconds(7 * 24 * 3600))
                .getResultList();
        Tuple row = rows.get(0);
        return new CaseAggregates(
                row.get("distinct_reporters") == null ? 0 : ((Number) row.get("distinct_reporters")).intValue(),
                row.get("reports_last_hour") == null ? 0 : ((Number) row.get("reports_last_hour")).intValue(),
                row.get("max_severity") == null ? 1 : ((Number) row.get("max_severity")).intValue(),
                row.get("average_trust") == null ? 0.5 : ((Number) row.get("average_trust")).doubleValue(),
                row.get("trusted_reporters") == null ? 0 : ((Number) row.get("trusted_reporters")).intValue(),
                row.get("reach") == null ? 0 : ((Number) row.get("reach")).longValue(),
                row.get("prior_actioned_cases") == null ? 0 : ((Number) row.get("prior_actioned_cases")).intValue());
    }

    public void updateCaseScore(
            long caseId,
            double score,
            String components,
            int distinctReporters,
            Instant lastReportedAt,
            Instant slaDueAt,
            boolean shadowWouldHide) {
        em.createNativeQuery("update moderation_case set risk_score = :score,"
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

    public void log(long caseId, Long moderatorId, String action, String reason, String components, Instant now) {
        em.createNativeQuery("insert into moderation_log (case_id, moderator_id,"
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

    public void hideTarget(String targetType, long targetId, Instant now) {
        String table = "POST".equals(targetType) ? "_post" : "post_comments";
        em.createNativeQuery("update " + table + " set hidden_at = :now" + " where id = :target and hidden_at is null")
                .setParameter("now", now)
                .setParameter("target", targetId)
                .executeUpdate();
    }

    public void unhideTarget(String targetType, long targetId) {
        String table = "POST".equals(targetType) ? "_post" : "post_comments";
        em.createNativeQuery("update " + table + " set hidden_at = null" + " where id = :target")
                .setParameter("target", targetId)
                .executeUpdate();
    }

    public void markAutoHidden(long caseId, Instant now) {
        em.createNativeQuery(
                        "update moderation_case set auto_hidden_at = :now," + " sla_due_at = :now where id = :caseId")
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
    }

    /** Fecha o caso e as denúncias abertas dele com a resolução. */
    public void resolveCase(
            long caseId, String caseStatus, String reportStatus, String resolution, long reviewerId, Instant now) {
        em.createNativeQuery("update moderation_case set status = :status," + " resolved_at = :now where id = :caseId")
                .setParameter("status", caseStatus)
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
        em.createNativeQuery("update content_report set status = :status,"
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
                        "select distinct reporter_id from content_report" + " where case_id = :caseId")
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.stream().map(row -> ((Number) row).longValue()).toList();
    }

    public void learnTrust(long userId, boolean actioned, Instant now) {
        double delta = actioned ? 0.05 : -0.03;
        int updated = em.createNativeQuery("update reporter_reputation set"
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
            em.createNativeQuery("insert into reporter_reputation (user_id,"
                            + " trust_score, actioned_count,"
                            + " dismissed_count, updated_at)"
                            + " values (:user, :trust, :a, :d, :now)"
                            + " on conflict do nothing")
                    .setParameter("user", userId)
                    .setParameter("trust", BigDecimal.valueOf(actioned ? 0.55 : 0.47))
                    .setParameter("a", actioned ? 1 : 0)
                    .setParameter("d", actioned ? 0 : 1)
                    .setParameter("now", now)
                    .executeUpdate();
        }
    }
}
