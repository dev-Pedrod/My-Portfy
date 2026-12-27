package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.privacy.application.ExpiredDataPurge;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Retenção das visualizações do portfólio (#879): o passo do job
 * diário consolida o detalhe com mais de ~60 dias no agregado
 * mensal (visitantes únicos do mês) e apaga o detalhe — o agregado
 * não carrega identificador nenhum.
 */
class PortfolioViewRetentionIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ExpiredDataPurge expiredPurge;

    private void insertView(long templateId, Long viewerId, String visitorKey, Instant viewedAt) {
        entityManager
                .createNativeQuery("insert into portfolio_view"
                        + " (owner_user_id, template_id, viewer_user_id, visitor_key, viewed_at)"
                        + " values (1, :template, :viewer, :key, :viewedAt)")
                .setParameter("template", templateId)
                .setParameter("viewer", viewerId)
                .setParameter("key", visitorKey)
                .setParameter("viewedAt", Timestamp.from(viewedAt))
                .executeUpdate();
    }

    private long count(String sql) {
        return ((Number) entityManager.createNativeQuery(sql).getSingleResult()).longValue();
    }

    private long monthlyVisitors(long templateId, LocalDate month) {
        Number count = (Number) entityManager
                .createNativeQuery("select unique_visitors from portfolio_view_monthly"
                        + " where template_id = :template and \"month\" = :month")
                .setParameter("template", templateId)
                .setParameter("month", java.sql.Date.valueOf(month))
                .getSingleResult();
        return count.longValue();
    }

    @Test
    void consolidaDetalheVencidoNoAgregadoMensalEApaga() {
        Instant now = Instant.now();
        // Meses fechados há mais de 60 dias, relativos a agora.
        LocalDate monthA = LocalDate.now(ZoneOffset.UTC).minusMonths(3).withDayOfMonth(1);
        LocalDate monthB = LocalDate.now(ZoneOffset.UTC).minusMonths(4).withDayOfMonth(1);
        Instant inA1 = monthA.plusDays(4).atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant inA2 = monthA.plusDays(14).atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant inB = monthB.plusDays(2).atStartOfDay(ZoneOffset.UTC).toInstant();

        insertView(9001L, null, "a".repeat(64), inA1);
        insertView(9001L, 42L, null, inA2);
        insertView(9001L, null, "b".repeat(64), inB);
        insertView(9002L, null, "c".repeat(64), inA1);
        // Recente: fica no detalhe.
        insertView(9001L, null, "d".repeat(64), now.minus(5, ChronoUnit.DAYS));
        // Agregado pré-existente do mesmo mês: a consolidação soma.
        entityManager
                .createNativeQuery("insert into portfolio_view_monthly (template_id, \"month\", unique_visitors)"
                        + " values (9001, :month, 3)")
                .setParameter("month", java.sql.Date.valueOf(monthA))
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();

        var counts = expiredPurge.purgeExpired(now);

        assertThat(counts.portfolioViews()).isEqualTo(4);
        entityManager.clear();
        assertThat(monthlyVisitors(9001L, monthA)).isEqualTo(5);
        assertThat(monthlyVisitors(9001L, monthB)).isEqualTo(1);
        assertThat(monthlyVisitors(9002L, monthA)).isEqualTo(1);
        assertThat(count("select count(*) from portfolio_view")).isEqualTo(1);
        assertThat(count("select count(*) from portfolio_view where visitor_key = '" + "d".repeat(64) + "'"))
                .isEqualTo(1);

        // Segunda rodada não reconsolida o que já saiu do detalhe.
        var second = expiredPurge.purgeExpired(now);
        assertThat(second.portfolioViews()).isZero();
        assertThat(monthlyVisitors(9001L, monthA)).isEqualTo(5);
    }

    @Test
    void agregadoMensalNaoCarregaIdentificador() {
        @SuppressWarnings("unchecked")
        List<String> columns = entityManager
                .createNativeQuery("select column_name from information_schema.columns"
                        + " where table_name = 'PORTFOLIO_VIEW_MONTHLY'")
                .getResultList();
        // "month" é gravado citado (minúsculo) no H2; os demais, maiúsculos.
        assertThat(columns.stream().map(String::toUpperCase).toList())
                .containsExactlyInAnyOrder("ID", "TEMPLATE_ID", "MONTH", "UNIQUE_VISITORS");
    }
}
