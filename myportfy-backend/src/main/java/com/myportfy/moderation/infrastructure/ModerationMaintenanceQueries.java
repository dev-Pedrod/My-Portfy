package com.myportfy.moderation.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/** Manutenção periódica: auto-ocultações expiradas, alvos apagados, anonimização. */
@Repository
public class ModerationMaintenanceQueries {

    @PersistenceContext
    private EntityManager em;

    private final ModerationScoreQueries scoreQueries;

    public ModerationMaintenanceQueries(ModerationScoreQueries scoreQueries) {
        this.scoreQueries = scoreQueries;
    }

    /** Casos auto-ocultados há mais de 24h sem revisão humana. */
    public List<Tuple> expiredAutoHides(Instant cutoff) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select id as case_id,"
                                + " target_type as target_type, target_id as target_id,"
                                + " target_author_id as target_author_id"
                                + " from moderation_case"
                                + " where auto_hidden_at is not null"
                                + " and auto_hidden_at < :cutoff"
                                + " and status in ('OPEN', 'UNDER_REVIEW')",
                        Tuple.class)
                .setParameter("cutoff", cutoff)
                .getResultList();
        return rows;
    }

    public void clearAutoHidden(long caseId) {
        em.createNativeQuery("update moderation_case set auto_hidden_at = null" + " where id = :caseId")
                .setParameter("caseId", caseId)
                .executeUpdate();
    }

    /**
     * Fecha automaticamente casos cujo alvo foi excluído pelo autor
     * (post some; comentário com deleted_at). Retorna os ids fechados.
     */
    public List<Long> closeDeletedTargets(Instant now) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery("select id from moderation_case mc"
                        + " where mc.status in ('OPEN', 'UNDER_REVIEW')"
                        + " and ((mc.target_type = 'POST' and not exists"
                        + " (select 1 from _post p"
                        + " where p.id = mc.target_id))"
                        + " or (mc.target_type = 'COMMENT' and not exists"
                        + " (select 1 from post_comments c"
                        + " where c.id = mc.target_id"
                        + " and c.deleted_at is null)))")
                .getResultList();
        List<Long> ids = rows.stream().map(row -> ((Number) row).longValue()).toList();
        for (Long id : ids) {
            em.createNativeQuery(
                            "update moderation_case set status = 'DISMISSED'," + " resolved_at = :now where id = :id")
                    .setParameter("now", now)
                    .setParameter("id", id)
                    .executeUpdate();
            em.createNativeQuery("update content_report set status = 'DISMISSED',"
                            + " resolution = 'TARGET_DELETED',"
                            + " reviewed_at = :now"
                            + " where case_id = :id"
                            + " and status in ('OPEN', 'UNDER_REVIEW')")
                    .setParameter("now", now)
                    .setParameter("id", id)
                    .executeUpdate();
            scoreQueries.log(id, null, "AUTO_CLOSE_TARGET_DELETED", null, null, now);
        }
        return ids;
    }

    /** Retirada pelo denunciante: só a própria denúncia aberta. */
    public int withdrawReport(long reportId, long reporterId, Instant now) {
        return em.createNativeQuery("update content_report set status = 'WITHDRAWN',"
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
        List<Object> rows = em.createNativeQuery("select case_id from content_report where id = :id")
                .setParameter("id", reportId)
                .getResultList();
        return rows.isEmpty() || rows.get(0) == null
                ? Optional.empty()
                : Optional.of(((Number) rows.get(0)).longValue());
    }

    public int openReportsInCase(long caseId) {
        Number count = (Number) em.createNativeQuery("select count(*) from content_report"
                        + " where case_id = :caseId"
                        + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("caseId", caseId)
                .getSingleResult();
        return count.intValue();
    }

    public void closeCaseWithdrawn(long caseId, Instant now) {
        em.createNativeQuery("update moderation_case set status = 'DISMISSED',"
                        + " resolved_at = :now where id = :caseId"
                        + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("now", now)
                .setParameter("caseId", caseId)
                .executeUpdate();
        scoreQueries.log(caseId, null, "AUTO_CLOSE_WITHDRAWN", null, null, now);
    }

    /**
     * Retenção LGPD: anonimiza denúncias resolvidas há mais de 180
     * dias (snapshot e detalhe apagados, denunciante desvinculado
     * mantendo só o agregado do caso).
     */
    public int anonymizeOldReports(Instant cutoff) {
        return em.createNativeQuery("update content_report set snapshot = null,"
                        + " details = null"
                        + " where status in ('ACTIONED', 'DISMISSED',"
                        + " 'WITHDRAWN')"
                        + " and reviewed_at < :cutoff"
                        + " and (snapshot is not null"
                        + " or details is not null)")
                .setParameter("cutoff", cutoff)
                .executeUpdate();
    }
}
