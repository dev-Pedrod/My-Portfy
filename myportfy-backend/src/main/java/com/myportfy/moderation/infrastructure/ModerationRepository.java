package com.myportfy.moderation.infrastructure;

import com.myportfy.moderation.api.response.MyReportResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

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
    public record Target(long authorId, String snapshot, long reach) {}

    public Optional<Target> postTarget(long postId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select user_id as author_id,"
                                + " coalesce(title, '') || E'\\n'"
                                + " || coalesce(content, '')"
                                + " || case when imageurl is null then ''"
                                + " else E'\\n' || imageurl end as snapshot,"
                                + " reaction_count + comment_count as reach"
                                // Oculto = inexistente para denúncia
                                // (404 igual ao id que não existe):
                                // sem oráculo de existência/moderação.
                                + " from _post where id = :id"
                                + " and hidden_at is null",
                        Tuple.class)
                .setParameter("id", postId)
                .getResultList();
        return rows.isEmpty()
                ? Optional.empty()
                : Optional.of(new Target(
                        ((Number) rows.get(0).get("author_id")).longValue(),
                        (String) rows.get(0).get("snapshot"),
                        ((Number) rows.get(0).get("reach")).longValue()));
    }

    /** Id interno do comentário pelo identificador público (#571). */
    /** Id interno da publicação pelo identificador público (#569). */
    public Optional<Long> postIdByPublicId(java.util.UUID publicId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery("select p.id as id from _post p where p.public_id = :pid", Tuple.class)
                .setParameter("pid", publicId)
                .getResultList();
        return rows.isEmpty()
                ? Optional.empty()
                : Optional.of(((Number) rows.get(0).get("id")).longValue());
    }

    public Optional<Long> commentIdByPublicId(java.util.UUID publicId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select c.id as id from post_comments c where c.public_id = :pid", Tuple.class)
                .setParameter("pid", publicId)
                .getResultList();
        return rows.isEmpty()
                ? Optional.empty()
                : Optional.of(((Number) rows.get(0).get("id")).longValue());
    }

    public Optional<Target> commentTarget(long commentId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select c.author_id as author_id,"
                                + " coalesce(c.content, '')"
                                + " || case when c.image_url is null then ''"
                                + " else E'\\n' || c.image_url end as snapshot,"
                                + " c.reaction_count as reach"
                                + " from post_comments c"
                                + " join _post p on p.id = c.post_id"
                                + " where c.id = :id and c.deleted_at is null"
                                + " and c.hidden_at is null"
                                + " and p.hidden_at is null",
                        Tuple.class)
                .setParameter("id", commentId)
                .getResultList();
        return rows.isEmpty()
                ? Optional.empty()
                : Optional.of(new Target(
                        ((Number) rows.get(0).get("author_id")).longValue(),
                        (String) rows.get(0).get("snapshot"),
                        ((Number) rows.get(0).get("reach")).longValue()));
    }

    /** Caso aberto do alvo, se existir. */
    public Optional<Long> openCaseId(String targetType, long targetId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery("select id from moderation_case"
                        + " where target_type = :type"
                        + " and target_id = :target"
                        + " and status in ('OPEN', 'UNDER_REVIEW')")
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(((Number) rows.get(0)).longValue());
    }

    /** Id da denúncia aberta deste denunciante para o alvo, se houver. */
    public Optional<Long> openReportId(long reporterId, String targetType, long targetId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery("select id from content_report"
                        + " where reporter_id = :reporter"
                        + " and target_type = :type"
                        + " and target_id = :target"
                        + " and status = 'OPEN'")
                .setParameter("reporter", reporterId)
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(((Number) rows.get(0)).longValue());
    }

    public long insertCase(String targetType, long targetId, long authorId, Instant now) {
        em.createNativeQuery("insert into moderation_case (target_type, target_id,"
                        + " target_author_id, status, risk_score,"
                        + " distinct_reporters, first_reported_at,"
                        + " last_reported_at, shadow_would_hide, public_id)"
                        + " values (:type, :target, :author, 'OPEN',"
                        + " 0, 0, :now, :now, false, :publicId)")
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .setParameter("author", authorId)
                .setParameter("now", now)
                .setParameter("publicId", UUID.randomUUID())
                .executeUpdate();
        return openCaseId(targetType, targetId).orElseThrow();
    }

    /**
     * Insere a denúncia; o índice parcial único rejeita duplicada
     * aberta do mesmo denunciante/alvo.
     *
     * @return id da denúncia
     */
    public long insertReport(
            long reporterId,
            long caseId,
            String targetType,
            long targetId,
            long authorId,
            String reason,
            String details,
            String snapshot,
            Instant now) {
        em.createNativeQuery("insert into content_report (reporter_id, case_id,"
                        + " target_type, target_id, target_author_id,"
                        + " reason, details, snapshot, status,"
                        + " created_at, public_id)"
                        + " values (:reporter, :caseId, :type, :target,"
                        + " :author, :reason, :details, :snapshot,"
                        + " 'OPEN', :now, :publicId)")
                .setParameter("reporter", reporterId)
                .setParameter("caseId", caseId)
                .setParameter("type", targetType)
                .setParameter("target", targetId)
                .setParameter("author", authorId)
                .setParameter("reason", reason)
                .setParameter("details", details)
                .setParameter("snapshot", snapshot)
                .setParameter("now", now)
                .setParameter("publicId", UUID.randomUUID())
                .executeUpdate();
        Number id = (Number) em.createNativeQuery("select id from content_report"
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

    /** As denúncias do próprio denunciante, recentes primeiro (#757). */
    public List<MyReportResponse> myReports(long reporterId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select public_id, target_type, snapshot, reason, status, created_at"
                                + " from content_report where reporter_id = :reporter"
                                + " order by created_at desc, id desc",
                        Tuple.class)
                .setParameter("reporter", reporterId)
                .getResultList();
        return rows.stream()
                .map(row -> new MyReportResponse(
                        toUuid(row.get("public_id")),
                        (String) row.get("target_type"),
                        excerpt((String) row.get("snapshot")),
                        (String) row.get("reason"),
                        (String) row.get("status"),
                        ModerationInstants.toInstant(row.get("created_at"))))
                .toList();
    }

    private static final int SNAPSHOT_EXCERPT = 140;

    private static String excerpt(String snapshot) {
        if (snapshot == null) {
            return null;
        }
        String text = snapshot.strip();
        return text.length() <= SNAPSHOT_EXCERPT ? text : text.substring(0, SNAPSHOT_EXCERPT) + "…";
    }

    /** Resolve o publicId da denúncia para o id interno, sem vazar existência. */
    public Optional<Long> reportIdByPublicId(UUID publicId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery("select id from content_report where public_id = :publicId")
                .setParameter("publicId", publicId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(((Number) rows.get(0)).longValue());
    }

    private static UUID toUuid(Object value) {
        if (value instanceof UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes && bytes.length == 16) {
            // H2 devolve a coluna UUID como bytes; o Postgres, como UUID.
            java.nio.ByteBuffer buffer = java.nio.ByteBuffer.wrap(bytes);
            return new UUID(buffer.getLong(), buffer.getLong());
        }
        return UUID.fromString(String.valueOf(value));
    }

    /** Agregados do caso para o score, em 1 query indexada. */
}
