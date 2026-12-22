package com.myportfy.portfolio.application;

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
        jdbc.update(
                "delete from _template_sections"
                        + " where _template_id in (select id from _template"
                        + " where owner_id = ?)",
                userId);
        jdbc.update("delete from _template where owner_id = ?", userId);
        jdbc.update("delete from _portfolio_preset where owner_id = ?", userId);
    }
}
