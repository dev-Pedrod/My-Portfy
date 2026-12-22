package com.myportfy.moderation.infrastructure;

import com.myportfy.moderation.api.response.ModerationCaseResponse;
import com.myportfy.moderation.api.response.ModerationLogResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/** Fila de casos e log em projeção keyset, sem N+1. */
@Repository
public class ModerationCaseQueries {

    @PersistenceContext
    private EntityManager em;

    /**
     * Fila agrupada por risco, keyset (risk_score, first, id). Com
     * {@code resolvedHidden}, lista casos resolvidos cujo alvo
     * continua oculto (restauráveis), na mesma projeção.
     */
    public List<ModerationCaseResponse> queue(
            double cursorScore, Instant cursorFirst, long cursorId, int limit, Instant now, boolean resolvedHidden) {
        String sql = "select mc.id, mc.target_type, mc.target_id,"
                + " mc.target_author_id, au.username, mc.status,"
                + " mc.risk_score, mc.score_components,"
                + " mc.distinct_reporters,"
                + " (select r.reason from content_report r"
                + " where r.case_id = mc.id"
                + (resolvedHidden ? "" : " and r.status in ('OPEN', 'UNDER_REVIEW')")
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
        return rows.stream().map(row -> toCaseResponse(row, now)).toList();
    }

    private ModerationCaseResponse toCaseResponse(Object[] row, Instant now) {
        Instant sla = row[13] == null ? null : ModerationInstants.toInstant(row[13]);
        return new ModerationCaseResponse(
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
                ModerationInstants.toInstant(row[11]),
                ModerationInstants.toInstant(row[12]),
                sla,
                sla != null && sla.isBefore(now),
                row[14] == null ? null : ModerationInstants.toInstant(row[14]),
                Boolean.TRUE.equals(row[15]),
                Boolean.TRUE.equals(row[16]));
    }

    public Optional<ModerationCaseResponse> caseById(long caseId, Instant now) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select mc.id, mc.target_type, mc.target_id,"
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
        return rows.isEmpty() ? Optional.empty() : Optional.of(toCaseResponse(rows.get(0), now));
    }

    public List<ModerationLogResponse> caseLog(long caseId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select id, action, reason, components,"
                        + " moderator_id, created_at"
                        + " from moderation_log where case_id = :caseId"
                        + " order by created_at asc, id asc")
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.stream()
                .map(row -> new ModerationLogResponse(
                        ((Number) row[0]).longValue(),
                        (String) row[1],
                        (String) row[2],
                        (String) row[3],
                        row[4] == null ? null : ((Number) row[4]).longValue(),
                        ModerationInstants.toInstant(row[5])))
                .toList();
    }
}
