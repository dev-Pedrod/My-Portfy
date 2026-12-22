package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;

/**
 * Leitura do portfolio (publico e editor) em 2 queries de projecao:
 * cabecalho do template + dono, e secoes/itens com o post destacado
 * em join (antes: usuario + template/secoes + itens + 1 select por
 * post destacado). Sem entidade no persistence context.
 *
 * <p>Template inexistente ou antigo sem displayName volta com
 * {@code dto == null}: quem chama cai para o caminho de escrita que
 * cria/completa o padrao (raro, uma vez por usuario).</p>
 */
@Repository
public class PortfolioQueryRepository {

    @PersistenceContext
    private EntityManager em;

    public record Result(boolean userExists, PortfolioResponse response) {}

    private static final String HEADER_COLUMNS = "u.username, t.id, t.display_name, t.headline, t.bio, t.photo_url,"
            + " t.accent_color, t.heading_font, t.body_font,"
            + " t.background_color, t.text_color, t.heading_color,"
            + " t.button_color, t.button_text_color,"
            + " t.pf_logo_color, t.pf_logo_text,"
            + " t.pf_logo_image_url, t.pf_logo_image_alt,"
            + " t.pf_logo_image_height, t.pf_logo_alignment, t.cta_text,"
            + " t.pf_nav_projects_label, t.pf_nav_posts_label,"
            + " t.pf_nav_about_label, t.pf_nav_contact_label,"
            + " t.show_navbar, t.hero_alignment, t.container_width,"
            + " t.section_spacing, t.border_radius, t.button_style,"
            + " t.photo_zoom, t.photo_position_x, t.photo_position_y,"
            + " t.photo_size, t.photo_shape, t.photo_rotation,"
            // Contadores sociais agregados na mesma query do
            // cabecalho (sem N+1, orcamento de 2 mantido).
            + " (select count(*) from user_follow f"
            + " where f.following_id = u.id),"
            + " (select count(*) from user_follow f"
            + " where f.follower_id = u.id),"
            + " case when exists (select 1 from user_follow f"
            + " where f.follower_id = :viewer"
            + " and f.following_id = u.id)"
            + " then true else false end,"
            + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + ","
            + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer");

    /** Editor do dono: todas as seções, inclusive ocultas. */
    public Result byOwnerId(long ownerId) {
        return load("where u.id = :key", ownerId, false, ownerId);
    }

    /**
     * Público: seção oculta não sai nem no JSON.
     *
     * @param viewerId id de quem olha, ou -1 para anônimo
     */
    public Result byUsername(String username, long viewerId) {
        return load("where lower(u.username) = lower(:key)", username, true, viewerId);
    }

    private Result load(String where, Object key, boolean publicView, long viewerId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select " + HEADER_COLUMNS
                        + " from _user u"
                        + " left join _template t on t.owner_id = u.id"
                        + " and t.disabled_at is null"
                        + " " + where + " and u.disabled_at is null")
                .setParameter("key", key)
                .setParameter("viewer", viewerId)
                .getResultList();
        if (rows.isEmpty()) {
            return new Result(false, null);
        }
        Object[] row = rows.get(0);
        if (row[1] == null || row[2] == null) {
            // Sem template, ou template antigo so com navbar: o
            // caminho de escrita cria/completa o padrao.
            return new Result(true, null);
        }
        PortfolioResponse dto = PortfolioRowMapping.header(row);
        dto.setSections(sections(dto.getId(), publicView));
        return new Result(true, dto);
    }

    private List<PortfolioSectionResponse> sections(long templateId, boolean publicView) {
        String sql = "select s.id, s.section_type, s.title, s.text, s.visible,"
                + " s.sort_order, s.item_layout, s.item_background_color,"
                + " s.item_text_color, s.item_border_color, s.item_size,"
                + " s.item_spacing, s.social_display, s.text_alignment,"
                + " i.title, i.subtitle, i.description, i.image_url, i.link_url,"
                + " i.sort_order, i.post_id, i.icon,"
                + " p.title, p.content, p.imageurl,"
                + " p.reaction_count, p.comment_count, i.kind, s.title_alignment,"
                + " s.title_width_percent, s.text_width_percent"
                + " from _portfolio_section s"
                + " left join _portfolio_section_items i on i.section_id = s.id"
                + " left join _post p on p.id = i.post_id"
                + (publicView ? " and p.hidden_at is null" : "")
                + " where s.template_id = :templateId and s.disabled_at is null"
                + (publicView ? " and (s.visible is null or s.visible = true)" : "")
                + " order by s.sort_order asc, s.id asc, i.sort_order asc";
        @SuppressWarnings("unchecked")
        List<Object[]> rows =
                em.createNativeQuery(sql).setParameter("templateId", templateId).getResultList();
        Map<Long, PortfolioSectionResponse> byId = new LinkedHashMap<>();
        for (Object[] r : rows) {
            Long sectionId = PortfolioRowMapping.num(r[0]);
            PortfolioSectionResponse section = byId.computeIfAbsent(sectionId, id -> {
                PortfolioSectionResponse dto = new PortfolioSectionResponse();
                dto.setId(id);
                dto.setType(r[1] == null ? null : SectionType.valueOf(PortfolioRowMapping.str(r[1])));
                dto.setTitle(PortfolioRowMapping.str(r[2]));
                dto.setText(PortfolioRowMapping.str(r[3]));
                dto.setVisible(PortfolioRowMapping.bool(r[4]) == null || PortfolioRowMapping.bool(r[4]));
                dto.setSortOrder(PortfolioRowMapping.integer(r[5]));
                dto.setItemLayout(PortfolioRowMapping.str(r[6]));
                dto.setItemBackgroundColor(PortfolioRowMapping.str(r[7]));
                dto.setItemTextColor(PortfolioRowMapping.str(r[8]));
                dto.setItemBorderColor(PortfolioRowMapping.str(r[9]));
                dto.setItemSize(PortfolioRowMapping.str(r[10]));
                dto.setItemSpacing(PortfolioRowMapping.str(r[11]));
                dto.setSocialDisplay(PortfolioRowMapping.str(r[12]));
                dto.setTextAlignment(PortfolioRowMapping.str(r[13]));
                dto.setTitleAlignment(PortfolioRowMapping.str(r[28]));
                dto.setTitleWidthPercent(PortfolioRowMapping.integer(r[29]));
                dto.setTextWidthPercent(PortfolioRowMapping.integer(r[30]));
                dto.setItems(new ArrayList<>());
                return dto;
            });
            PortfolioItemResponse item = PortfolioRowMapping.item(section.getType(), r);
            if (item != null) {
                section.getItems().add(item);
            }
        }
        return new ArrayList<>(byId.values());
    }
}
