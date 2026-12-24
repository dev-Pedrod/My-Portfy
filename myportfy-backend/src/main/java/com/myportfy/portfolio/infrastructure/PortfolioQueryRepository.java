package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.domain.SectionType;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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

    private static final String HEADER_COLUMNS = "u.username as owner_username,"
            + " t.id as template_id, t.public_id as template_public_id, t.display_name as display_name,"
            + " t.headline as headline, t.bio as bio, t.photo_url as photo_url,"
            + " t.accent_color as accent_color, t.heading_font as heading_font,"
            + " t.body_font as body_font,"
            + " t.background_color as background_color, t.text_color as text_color,"
            + " t.heading_color as heading_color,"
            + " t.button_color as button_color, t.button_text_color as button_text_color,"
            + " t.pf_logo_color as logo_color, t.pf_logo_text as logo_text,"
            + " t.pf_logo_image_url as logo_image_url,"
            + " t.pf_logo_image_alt as logo_image_alt,"
            + " t.pf_logo_image_height as logo_image_height,"
            + " t.pf_logo_alignment as logo_alignment, t.cta_text as cta_text,"
            + " t.pf_nav_projects_label as nav_projects_label,"
            + " t.pf_nav_posts_label as nav_posts_label,"
            + " t.pf_nav_about_label as nav_about_label,"
            + " t.pf_nav_contact_label as nav_contact_label,"
            + " t.show_navbar as show_navbar, t.hero_alignment as hero_alignment,"
            + " t.container_width as container_width,"
            + " t.section_spacing as section_spacing, t.border_radius as border_radius,"
            + " t.button_style as button_style,"
            + " t.photo_zoom as photo_zoom, t.photo_position_x as photo_position_x,"
            + " t.photo_position_y as photo_position_y,"
            + " t.photo_size as photo_size, t.photo_shape as photo_shape,"
            + " t.photo_rotation as photo_rotation";

    /** Post destacado da seção de publicações, só com os campos do card. */
    public record FeaturedPost(
            long id,
            UUID publicId,
            String title,
            String content,
            String imageUrl,
            Integer reactionCount,
            Integer commentCount) {}

    /** Lote de posts destacados por id (1 query de projeção, sem entidade). */
    public Map<Long, FeaturedPost> featuredPosts(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select p.id as post_id, p.public_id as post_public_id,"
                                + " p.title as post_title, p.content as post_content,"
                                + " p.imageurl as post_imageurl,"
                                + " p.reaction_count as post_reaction_count,"
                                + " p.comment_count as post_comment_count"
                                + " from _post p where p.id in :ids",
                        Tuple.class)
                .setParameter("ids", ids)
                .getResultList();
        Map<Long, FeaturedPost> byId = new LinkedHashMap<>();
        for (Tuple r : rows) {
            long id = ((Number) r.get("post_id")).longValue();
            byId.put(
                    id,
                    new FeaturedPost(
                            id,
                            PortfolioRowMapping.uuid(r.get("post_public_id")),
                            PortfolioRowMapping.str(r.get("post_title")),
                            PortfolioRowMapping.str(r.get("post_content")),
                            PortfolioRowMapping.str(r.get("post_imageurl")),
                            PortfolioRowMapping.integer(r.get("post_reaction_count")),
                            PortfolioRowMapping.integer(r.get("post_comment_count"))));
        }
        return byId;
    }

    /** Editor do dono: todas as seções, inclusive ocultas. */
    public Result byOwnerId(long ownerId) {
        return load("where u.id = :key", ownerId, false);
    }

    /** Público: seção oculta não sai nem no JSON. */
    public Result byUsername(String username) {
        return load("where lower(u.username) = lower(:key)", username, true);
    }

    private Result load(String where, Object key, boolean publicView) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select " + HEADER_COLUMNS
                                + " from _user u"
                                + " left join _template t on t.owner_id = u.id"
                                + " and t.disabled_at is null"
                                + " " + where + " and u.disabled_at is null",
                        Tuple.class)
                .setParameter("key", key)
                .getResultList();
        if (rows.isEmpty()) {
            return new Result(false, null);
        }
        Tuple row = rows.get(0);
        if (row.get("template_id") == null || row.get("display_name") == null) {
            // Sem template, ou template antigo so com navbar: o
            // caminho de escrita cria/completa o padrao.
            return new Result(true, null);
        }
        PortfolioResponse dto = PortfolioRowMapping.header(row);
        dto.setSections(sections(((Number) row.get("template_id")).longValue(), publicView));
        return new Result(true, dto);
    }

    private List<PortfolioSectionResponse> sections(long templateId, boolean publicView) {
        String sql = "select s.id as section_id, s.section_type as section_type,"
                + " s.title as section_title, s.text as section_text,"
                + " s.visible as section_visible,"
                + " s.sort_order as section_sort_order, s.item_layout as item_layout,"
                + " s.item_background_color as item_background_color,"
                + " s.item_text_color as item_text_color,"
                + " s.item_border_color as item_border_color, s.item_size as item_size,"
                + " s.item_spacing as item_spacing, s.social_display as social_display,"
                + " s.text_alignment as text_alignment,"
                + " i.title as item_title, i.subtitle as item_subtitle,"
                + " i.description as item_description, i.image_url as item_image_url,"
                + " i.link_url as item_link_url,"
                + " i.sort_order as item_sort_order, i.post_id as item_post_id,"
                + " i.image_focus_x as item_image_focus_x, i.image_focus_y as item_image_focus_y,"
                + " i.image_scale as item_image_scale,"
                + " i.icon as item_icon,"
                + " p.title as post_title, p.content as post_content,"
                + " p.public_id as post_public_id,"
                + " p.imageurl as post_imageurl,"
                + " p.reaction_count as post_reaction_count,"
                + " p.comment_count as post_comment_count, i.kind as item_kind,"
                + " s.title_alignment as title_alignment,"
                + " s.title_width_percent as title_width_percent,"
                + " s.text_width_percent as text_width_percent"
                + " from _portfolio_section s"
                + " left join _portfolio_section_items i on i.section_id = s.id"
                + " left join _post p on p.id = i.post_id"
                + (publicView ? " and p.hidden_at is null" : "")
                + " where s.template_id = :templateId and s.disabled_at is null"
                + (publicView ? " and (s.visible is null or s.visible = true)" : "")
                + " order by s.sort_order asc, s.id asc, i.sort_order asc";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("templateId", templateId)
                .getResultList();
        Map<Long, PortfolioSectionResponse> byId = new LinkedHashMap<>();
        for (Tuple r : rows) {
            Long sectionId = PortfolioRowMapping.num(r.get("section_id"));
            PortfolioSectionResponse section = byId.computeIfAbsent(sectionId, id -> {
                PortfolioSectionResponse dto = new PortfolioSectionResponse();
                dto.setType(
                        r.get("section_type") == null
                                ? null
                                : SectionType.valueOf(PortfolioRowMapping.str(r.get("section_type"))));
                dto.setTitle(PortfolioRowMapping.str(r.get("section_title")));
                dto.setText(PortfolioRowMapping.str(r.get("section_text")));
                dto.setVisible(PortfolioRowMapping.bool(r.get("section_visible")) == null
                        || PortfolioRowMapping.bool(r.get("section_visible")));
                dto.setSortOrder(PortfolioRowMapping.integer(r.get("section_sort_order")));
                dto.setItemLayout(PortfolioRowMapping.str(r.get("item_layout")));
                dto.setItemBackgroundColor(PortfolioRowMapping.str(r.get("item_background_color")));
                dto.setItemTextColor(PortfolioRowMapping.str(r.get("item_text_color")));
                dto.setItemBorderColor(PortfolioRowMapping.str(r.get("item_border_color")));
                dto.setItemSize(PortfolioRowMapping.str(r.get("item_size")));
                dto.setItemSpacing(PortfolioRowMapping.str(r.get("item_spacing")));
                dto.setSocialDisplay(PortfolioRowMapping.str(r.get("social_display")));
                dto.setTextAlignment(PortfolioRowMapping.str(r.get("text_alignment")));
                dto.setTitleAlignment(PortfolioRowMapping.str(r.get("title_alignment")));
                dto.setTitleWidthPercent(PortfolioRowMapping.integer(r.get("title_width_percent")));
                dto.setTextWidthPercent(PortfolioRowMapping.integer(r.get("text_width_percent")));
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
