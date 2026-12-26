package com.myportfy.moderation.infrastructure;

import com.myportfy.moderation.api.response.ModerationCaseResponse;
import com.myportfy.moderation.api.response.ModerationLogResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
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
        String sql = "select mc.id as case_id, mc.target_type as target_type,"
                + " mc.target_id as target_id,"
                + " au.username as author_username,"
                + " mc.risk_score as risk_score, mc.score_components as score_components,"
                + " mc.distinct_reporters as distinct_reporters,"
                + " (select r.reason from content_report r"
                + " where r.case_id = mc.id"
                + (resolvedHidden ? "" : " and r.status in ('OPEN', 'UNDER_REVIEW')")
                + " group by r.reason order by count(*) desc, r.reason"
                + " limit 1) as top_reason,"
                + " (select r.snapshot from content_report r"
                + " where r.case_id = mc.id order by r.created_at, r.id"
                + " limit 1) as snapshot,"
                + " mc.first_reported_at as first_reported_at,"
                + " mc.sla_due_at as sla_due_at, mc.auto_hidden_at as auto_hidden_at,"
                + " mc.shadow_would_hide as shadow_would_hide,"
                + " case when mc.target_type = 'POST'"
                + " then exists (select 1 from _post p"
                + " where p.id = mc.target_id and p.hidden_at is not null)"
                + " else exists (select 1 from post_comments c"
                + " where c.id = mc.target_id and c.hidden_at is not null)"
                + " end as target_hidden"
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
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("cursorScore", BigDecimal.valueOf(cursorScore))
                .setParameter("cursorFirst", cursorFirst)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        return rows.stream().map(row -> toCaseResponse(row, now)).toList();
    }

    private ModerationCaseResponse toCaseResponse(Tuple row, Instant now) {
        // sla_due_at segue selecionado só para derivar slaOverdue;
        // ele e os demais campos sem consumidor não saem na resposta.
        Instant sla = row.get("sla_due_at") == null ? null : ModerationInstants.toInstant(row.get("sla_due_at"));
        return new ModerationCaseResponse(
                ((Number) row.get("case_id")).longValue(),
                (String) row.get("target_type"),
                ((Number) row.get("target_id")).longValue(),
                (String) row.get("author_username"),
                ((Number) row.get("risk_score")).doubleValue(),
                (String) row.get("score_components"),
                ((Number) row.get("distinct_reporters")).intValue(),
                (String) row.get("top_reason"),
                (String) row.get("snapshot"),
                ModerationInstants.toInstant(row.get("first_reported_at")),
                sla != null && sla.isBefore(now),
                row.get("auto_hidden_at") == null ? null : ModerationInstants.toInstant(row.get("auto_hidden_at")),
                Boolean.TRUE.equals(row.get("shadow_would_hide")),
                Boolean.TRUE.equals(row.get("target_hidden")));
    }

    public Optional<ModerationCaseResponse> caseById(long caseId, Instant now) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select mc.id as case_id,"
                                + " mc.target_type as target_type, mc.target_id as target_id,"
                                + " au.username as author_username,"
                                + " mc.risk_score as risk_score,"
                                + " mc.score_components as score_components,"
                                + " mc.distinct_reporters as distinct_reporters,"
                                + " (select r.reason from content_report r"
                                + " where r.case_id = mc.id"
                                + " group by r.reason"
                                + " order by count(*) desc, r.reason limit 1) as top_reason,"
                                + " (select r.snapshot from content_report r"
                                + " where r.case_id = mc.id"
                                + " order by r.created_at, r.id limit 1) as snapshot,"
                                + " mc.first_reported_at as first_reported_at,"
                                + " mc.sla_due_at as sla_due_at,"
                                + " mc.auto_hidden_at as auto_hidden_at,"
                                + " mc.shadow_would_hide as shadow_would_hide,"
                                + " case when mc.target_type = 'POST'"
                                + " then exists (select 1 from _post p"
                                + " where p.id = mc.target_id"
                                + " and p.hidden_at is not null)"
                                + " else exists (select 1 from post_comments c"
                                + " where c.id = mc.target_id"
                                + " and c.hidden_at is not null) end as target_hidden"
                                + " from moderation_case mc"
                                + " left join _user au"
                                + " on au.id = mc.target_author_id"
                                + " where mc.id = :caseId",
                        Tuple.class)
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(toCaseResponse(rows.get(0), now));
    }

    /** Leitura interna completa do caso, para os fluxos de decisão. */
    public Optional<ModerationCaseData> caseDataById(long caseId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select mc.id as case_id,"
                                + " mc.target_type as target_type, mc.target_id as target_id,"
                                + " mc.target_author_id as target_author_id,"
                                + " mc.status as status,"
                                + " mc.score_components as score_components,"
                                + " case when mc.target_type = 'POST'"
                                + " then exists (select 1 from _post p"
                                + " where p.id = mc.target_id"
                                + " and p.hidden_at is not null)"
                                + " else exists (select 1 from post_comments c"
                                + " where c.id = mc.target_id"
                                + " and c.hidden_at is not null) end as target_hidden"
                                + " from moderation_case mc"
                                + " where mc.id = :caseId",
                        Tuple.class)
                .setParameter("caseId", caseId)
                .getResultList();
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        Tuple row = rows.get(0);
        return Optional.of(new ModerationCaseData(
                ((Number) row.get("case_id")).longValue(),
                (String) row.get("target_type"),
                ((Number) row.get("target_id")).longValue(),
                ((Number) row.get("target_author_id")).longValue(),
                (String) row.get("status"),
                (String) row.get("score_components"),
                Boolean.TRUE.equals(row.get("target_hidden"))));
    }

    public List<ModerationLogResponse> caseLog(long caseId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select id as log_id,"
                                + " action as action, reason as reason,"
                                + " created_at as created_at"
                                + " from moderation_log where case_id = :caseId"
                                + " order by created_at asc, id asc",
                        Tuple.class)
                .setParameter("caseId", caseId)
                .getResultList();
        return rows.stream()
                .map(row -> new ModerationLogResponse(
                        ((Number) row.get("log_id")).longValue(),
                        (String) row.get("action"),
                        (String) row.get("reason"),
                        ModerationInstants.toInstant(row.get("created_at"))))
                .toList();
    }
}
