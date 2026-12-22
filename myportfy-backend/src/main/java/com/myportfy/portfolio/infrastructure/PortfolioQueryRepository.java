package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.api.PortfolioDto;
import com.myportfy.portfolio.api.PortfolioItemDto;
import com.myportfy.portfolio.api.PortfolioSectionDto;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.identity.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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

    public record Result(boolean userExists, PortfolioDto dto) {
    }

    private static final String HEADER_COLUMNS =
            "u.username, t.id, t.display_name, t.headline, t.bio, t.photo_url,"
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
        return load("where lower(u.username) = lower(:key)", username, true,
                viewerId);
    }

    private Result load(String where, Object key, boolean publicView,
                        long viewerId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select " + HEADER_COLUMNS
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
        PortfolioDto dto = header(row);
        dto.setSections(sections(dto.getId(), publicView));
        return new Result(true, dto);
    }

    private PortfolioDto header(Object[] r) {
        PortfolioDto dto = new PortfolioDto();
        dto.setUsername(str(r[0]));
        dto.setId(num(r[1]));
        dto.setDisplayName(str(r[2]));
        dto.setHeadline(str(r[3]));
        dto.setBio(str(r[4]));
        dto.setPhotoUrl(str(r[5]));
        dto.setAccentColor(str(r[6]));
        dto.setHeadingFont(str(r[7]));
        dto.setBodyFont(str(r[8]));
        dto.setBackgroundColor(str(r[9]));
        dto.setTextColor(str(r[10]));
        dto.setHeadingColor(str(r[11]));
        dto.setButtonColor(str(r[12]));
        dto.setButtonTextColor(str(r[13]));
        dto.setLogoColor(str(r[14]));
        dto.setLogoText(str(r[15]));
        dto.setLogoImageUrl(str(r[16]));
        dto.setLogoImageAlt(str(r[17]));
        dto.setLogoImageHeight(integer(r[18]));
        dto.setLogoAlignment(str(r[19]));
        dto.setCtaText(str(r[20]));
        dto.setNavProjectsLabel(str(r[21]));
        dto.setNavPostsLabel(str(r[22]));
        dto.setNavAboutLabel(str(r[23]));
        dto.setNavContactLabel(str(r[24]));
        dto.setShowNavbar(bool(r[25]));
        dto.setHeroAlignment(str(r[26]));
        dto.setContainerWidth(str(r[27]));
        dto.setSectionSpacing(str(r[28]));
        dto.setBorderRadius(str(r[29]));
        dto.setButtonStyle(str(r[30]));
        dto.setPhotoZoom(dbl(r[31]));
        dto.setPhotoPositionX(dbl(r[32]));
        dto.setPhotoPositionY(dbl(r[33]));
        dto.setPhotoSize(integer(r[34]));
        dto.setPhotoShape(str(r[35]));
        dto.setPhotoRotation(dbl(r[36]));
        dto.setFollowerCount(num(r[37]));
        dto.setFollowingCount(num(r[38]));
        dto.setFollowedByMe(bool(r[39]));
        dto.setMutedByMe(bool(r[40]));
        dto.setBlockedByMe(bool(r[41]));
        return dto;
    }

    private List<PortfolioSectionDto> sections(long templateId, boolean publicView) {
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
                + (publicView
                        ? " and (s.visible is null or s.visible = true)" : "")
                + " order by s.sort_order asc, s.id asc, i.sort_order asc";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("templateId", templateId)
                .getResultList();
        Map<Long, PortfolioSectionDto> byId = new LinkedHashMap<>();
        for (Object[] r : rows) {
            Long sectionId = num(r[0]);
            PortfolioSectionDto section = byId.computeIfAbsent(sectionId, id -> {
                PortfolioSectionDto dto = new PortfolioSectionDto();
                dto.setId(id);
                dto.setType(r[1] == null ? null : SectionType.valueOf(str(r[1])));
                dto.setTitle(str(r[2]));
                dto.setText(str(r[3]));
                dto.setVisible(bool(r[4]) == null || bool(r[4]));
                dto.setSortOrder(integer(r[5]));
                dto.setItemLayout(str(r[6]));
                dto.setItemBackgroundColor(str(r[7]));
                dto.setItemTextColor(str(r[8]));
                dto.setItemBorderColor(str(r[9]));
                dto.setItemSize(str(r[10]));
                dto.setItemSpacing(str(r[11]));
                dto.setSocialDisplay(str(r[12]));
                dto.setTextAlignment(str(r[13]));
                dto.setTitleAlignment(str(r[28]));
                dto.setTitleWidthPercent(integer(r[29]));
                dto.setTextWidthPercent(integer(r[30]));
                dto.setItems(new ArrayList<>());
                return dto;
            });
            PortfolioItemDto item = item(section.getType(), r);
            if (item != null) {
                section.getItems().add(item);
            }
        }
        return new ArrayList<>(byId.values());
    }

    private PortfolioItemDto item(SectionType type, Object[] r) {
        boolean hasItem = r[14] != null || r[15] != null || r[16] != null
                || r[17] != null || r[18] != null || r[19] != null
                || r[20] != null || r[21] != null || r[27] != null;
        if (!hasItem) {
            return null;
        }
        if (type == SectionType.POSTS) {
            // Titulo/trecho/imagem/contadores do post atual; post
            // apagado some da secao sem quebrar o portfolio. O
            // trecho e o content do post (sem campo description).
            if (r[20] == null || r[25] == null) {
                return null;
            }
            PortfolioItemDto dto = new PortfolioItemDto(
                    str(r[22]), null, str(r[23]),
                    str(r[24]), null, integer(r[19]));
            dto.setPostId(num(r[20]));
            dto.setReactionCount(integer(r[25]));
            dto.setCommentCount(integer(r[26]));
            return dto;
        }
        PortfolioItemDto dto = new PortfolioItemDto(
                str(r[14]), str(r[15]), str(r[16]), str(r[17]), str(r[18]),
                integer(r[19]));
        dto.setIcon(str(r[21]));
        dto.setKind(str(r[27]));
        return dto;
    }

    private static String str(Object value) {
        return value == null ? null : value.toString();
    }

    private static Long num(Object value) {
        return value == null ? null : ((Number) value).longValue();
    }

    private static Integer integer(Object value) {
        return value == null ? null : ((Number) value).intValue();
    }

    private static Double dbl(Object value) {
        return value == null ? null : ((Number) value).doubleValue();
    }

    private static Boolean bool(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Boolean b) {
            return b;
        }
        return ((Number) value).intValue() != 0;
    }
}
