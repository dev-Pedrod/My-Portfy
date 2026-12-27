package com.myportfy.portfolio.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * Visualizações únicas da página pública do portfólio (#879): a
 * linha de {@code portfolio_view} é única por (portfólio,
 * visitante) — a unicidade mora nos índices únicos parciais da
 * V59 e o insert a respeita duas vezes, pelo {@code not exists}
 * (que vale também no schema de teste, sem os índices parciais) e
 * pelo {@code on conflict do nothing}. Cada registro é 1 projeção
 * de resolução + 1 insert condicional.
 */
@Repository
public class PortfolioViewRepository {

    @PersistenceContext
    private EntityManager em;

    /** Alvo do beacon: o portfólio endereçado pelo publicId e o dono dele. */
    public record Target(long templateId, long ownerUserId) {}

    /**
     * Resolve o publicId para (template, dono) na mesma régua da
     * leitura pública: template e dono ativos — portfólio de conta
     * desativada não é exibido nem conta visita.
     */
    public Optional<Target> findTarget(UUID templatePublicId) {
        List<?> rows = em.createNativeQuery("select t.id, t.owner_id from _template t"
                        + " join _user u on u.id = t.owner_id"
                        + " where t.public_id = :publicId"
                        + " and t.disabled_at is null and u.disabled_at is null")
                .setParameter("publicId", templatePublicId)
                .getResultList();
        if (rows.isEmpty()) return Optional.empty();
        Object[] row = (Object[]) rows.get(0);
        return Optional.of(new Target(((Number) row[0]).longValue(), ((Number) row[1]).longValue()));
    }

    /** Visita de conta logada: a chave da linha é o viewer_user_id. */
    public void registerByViewer(long templateId, long ownerUserId, long viewerUserId, Instant now) {
        em.createNativeQuery("insert into portfolio_view"
                        + " (owner_user_id, template_id, viewer_user_id, visitor_key, viewed_at)"
                        + " select :owner, :template, :viewer, null, :now"
                        + " where not exists (select 1 from portfolio_view pv"
                        + " where pv.template_id = :template and pv.viewer_user_id = :viewer)"
                        + " on conflict do nothing")
                .setParameter("owner", ownerUserId)
                .setParameter("template", templateId)
                .setParameter("viewer", viewerUserId)
                .setParameter("now", Timestamp.from(now))
                .executeUpdate();
    }

    /** Visita anônima: a chave da linha é o hash do cookie visitor_id. */
    public void registerByVisitor(long templateId, long ownerUserId, String visitorKey, Instant now) {
        em.createNativeQuery("insert into portfolio_view"
                        + " (owner_user_id, template_id, viewer_user_id, visitor_key, viewed_at)"
                        + " select :owner, :template, null, :visitorKey, :now"
                        + " where not exists (select 1 from portfolio_view pv"
                        + " where pv.template_id = :template and pv.visitor_key = :visitorKey)"
                        + " on conflict do nothing")
                .setParameter("owner", ownerUserId)
                .setParameter("template", templateId)
                .setParameter("visitorKey", visitorKey)
                .setParameter("now", Timestamp.from(now))
                .executeUpdate();
    }
}
