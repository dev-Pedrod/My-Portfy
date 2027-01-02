package com.myportfy.portfolio.application;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo portfolio: portfólio, seções e presets
 * só são apagados aqui. Prazos são do módulo privacy.
 */
@Service
public class PortfolioRetention {

    private final JdbcTemplate jdbc;

    public PortfolioRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<String> templateImageUrls(Long userId) {
        List<String> images = new java.util.ArrayList<>();
        images.addAll(jdbc.queryForList(
                "select photo_url from _template where owner_id = ? and photo_url is not null", String.class, userId));
        images.addAll(jdbc.queryForList(
                "select pf_logo_image_url from _template where owner_id = ? and pf_logo_image_url is not null",
                String.class,
                userId));
        return images;
    }

    public List<String> sectionItemImageUrls(Long userId) {
        return jdbc.queryForList(
                "select i.image_url from _portfolio_section_items i"
                        + " join _portfolio_section s"
                        + " on s.id = i.section_id"
                        + " join _template t on t.id = s.template_id"
                        + " where t.owner_id = ?"
                        + " and i.image_url is not null",
                String.class,
                userId);
    }

    /** Grupo de consolidação: visitantes únicos de um portfólio num mês vencido. */
    private record MonthlyVisitors(long templateId, LocalDate month, int visitors) {}

    /**
     * Visualizações da página pública fora da retenção (#879): o
     * detalhe vencido consolida no agregado mensal e é apagado.
     * Cada linha do detalhe já é um visitante único do portfólio,
     * então o agregado do mês é a contagem das linhas dele — e não
     * carrega identificador nenhum (nem conta, nem hash).
     *
     * @return quantas linhas de detalhe foram consolidadas e apagadas
     */
    public int consolidatePortfolioViewsOlderThan(Instant cutoff) {
        Timestamp limit = Timestamp.from(cutoff);
        List<MonthlyVisitors> groups = jdbc.query(
                "select template_id, extract(year from viewed_at) as view_year,"
                        + " extract(month from viewed_at) as view_month, count(*) as visitors"
                        + " from portfolio_view where viewed_at < ?"
                        + " group by template_id, view_year, view_month",
                (rs, row) -> new MonthlyVisitors(
                        rs.getLong("template_id"),
                        LocalDate.of(rs.getInt("view_year"), rs.getInt("view_month"), 1),
                        rs.getInt("visitors")),
                limit);
        for (MonthlyVisitors group : groups) {
            // "month" citado: MONTH é palavra reservada no H2.
            int updated = jdbc.update(
                    "update portfolio_view_monthly set unique_visitors = unique_visitors + ?"
                            + " where template_id = ? and \"month\" = ?",
                    group.visitors(),
                    group.templateId(),
                    java.sql.Date.valueOf(group.month()));
            if (updated == 0) {
                jdbc.update(
                        "insert into portfolio_view_monthly (template_id, \"month\", unique_visitors)"
                                + " values (?, ?, ?)",
                        group.templateId(),
                        java.sql.Date.valueOf(group.month()),
                        group.visitors());
            }
        }
        return jdbc.update("delete from portfolio_view where viewed_at < ?", limit);
    }

    public void deletePortfolioForUser(Long userId) {
        jdbc.update(
                "delete from _portfolio_section_items"
                        + " where section_id in (select s.id"
                        + " from _portfolio_section s"
                        + " join _template t on t.id = s.template_id"
                        + " where t.owner_id = ?)",
                userId);
        jdbc.update(
                "delete from _portfolio_section"
                        + " where template_id in (select id from _template"
                        + " where owner_id = ?)",
                userId);
        jdbc.update("delete from _template where owner_id = ?", userId);
        jdbc.update("delete from _portfolio_preset where owner_id = ?", userId);
    }
}
