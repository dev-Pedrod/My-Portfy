package com.myportfy.portfolio.infrastructure;

import com.myportfy.media.application.ImageDelivery;
import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.domain.SectionType;
import jakarta.persistence.Tuple;
import java.math.BigDecimal;
import java.util.UUID;

/** Linha nativa da projeção do portfólio -> payload de leitura. */
final class PortfolioRowMapping {

    private PortfolioRowMapping() {}

    static PortfolioResponse header(Tuple r) {
        PortfolioResponse dto = new PortfolioResponse();
        dto.setUsername(str(r.get("owner_username")));
        dto.setPublicId(uuid(r.get("template_public_id")));
        dto.setDisplayName(str(r.get("display_name")));
        dto.setHeadline(str(r.get("headline")));
        dto.setBio(str(r.get("bio")));
        dto.setPhotoUrl(str(r.get("photo_url")));
        dto.setAccentColor(str(r.get("accent_color")));
        dto.setHeadingFont(str(r.get("heading_font")));
        dto.setBodyFont(str(r.get("body_font")));
        dto.setBackgroundColor(str(r.get("background_color")));
        dto.setTextColor(str(r.get("text_color")));
        dto.setHeadingColor(str(r.get("heading_color")));
        dto.setButtonColor(str(r.get("button_color")));
        dto.setButtonTextColor(str(r.get("button_text_color")));
        dto.setLogoColor(str(r.get("logo_color")));
        dto.setLogoText(str(r.get("logo_text")));
        dto.setLogoImageUrl(str(r.get("logo_image_url")));
        dto.setLogoImageAlt(str(r.get("logo_image_alt")));
        dto.setLogoImageHeight(integer(r.get("logo_image_height")));
        dto.setLogoAlignment(str(r.get("logo_alignment")));
        dto.setCtaText(str(r.get("cta_text")));
        dto.setNavProjectsLabel(str(r.get("nav_projects_label")));
        dto.setNavPostsLabel(str(r.get("nav_posts_label")));
        dto.setNavAboutLabel(str(r.get("nav_about_label")));
        dto.setNavContactLabel(str(r.get("nav_contact_label")));
        dto.setShowNavbar(bool(r.get("show_navbar")));
        dto.setHeroAlignment(str(r.get("hero_alignment")));
        dto.setContainerWidth(str(r.get("container_width")));
        dto.setSectionSpacing(str(r.get("section_spacing")));
        dto.setBorderRadius(str(r.get("border_radius")));
        dto.setButtonStyle(str(r.get("button_style")));
        dto.setPhotoZoom(dbl(r.get("photo_zoom")));
        dto.setPhotoPositionX(dbl(r.get("photo_position_x")));
        dto.setPhotoPositionY(dbl(r.get("photo_position_y")));
        dto.setPhotoSize(integer(r.get("photo_size")));
        dto.setPhotoShape(str(r.get("photo_shape")));
        dto.setPhotoRotation(dbl(r.get("photo_rotation")));
        return dto;
    }

    static PortfolioItemResponse item(SectionType type, Tuple r) {
        boolean hasItem = r.get("item_title") != null
                || r.get("item_subtitle") != null
                || r.get("item_description") != null
                || r.get("item_image_url") != null
                || r.get("item_link_url") != null
                || r.get("item_sort_order") != null
                || r.get("item_post_id") != null
                || r.get("item_icon") != null
                || r.get("item_kind") != null;
        if (!hasItem) {
            return null;
        }
        if (type == SectionType.POSTS) {
            // Titulo/trecho/imagem/contadores do post atual; post
            // apagado some da secao sem quebrar o portfolio. O
            // trecho e o content do post (sem campo description).
            if (r.get("item_post_id") == null || r.get("post_reaction_count") == null) {
                return null;
            }
            PortfolioItemResponse dto = new PortfolioItemResponse(
                    str(r.get("post_title")),
                    null,
                    str(r.get("post_content")),
                    // Post destacado é miniatura de grade (#1093).
                    ImageDelivery.derive(str(r.get("post_imageurl")), ImageDelivery.Surface.PORTFOLIO_THUMBNAIL),
                    null,
                    integer(r.get("item_sort_order")));
            dto.setPostId(num(r.get("item_post_id")));
            dto.setPostPublicId(uuid(r.get("post_public_id")));
            dto.setReactionCount(integer(r.get("post_reaction_count")));
            dto.setCommentCount(integer(r.get("post_comment_count")));
            return dto;
        }
        String kind = str(r.get("item_kind"));
        PortfolioItemResponse dto = new PortfolioItemResponse(
                str(r.get("item_title")),
                str(r.get("item_subtitle")),
                str(r.get("item_description")),
                // Derivada por tipo de bloco (#1093): imagem principal
                // no bloco IMAGE, miniatura de grade nos demais.
                ImageDelivery.derive(
                        str(r.get("item_image_url")),
                        "IMAGE".equals(kind)
                                ? ImageDelivery.Surface.PORTFOLIO_MAIN
                                : ImageDelivery.Surface.PORTFOLIO_THUMBNAIL),
                str(r.get("item_link_url")),
                integer(r.get("item_sort_order")));
        dto.setIcon(str(r.get("item_icon")));
        dto.setKind(kind);
        dto.setImageFocusX(decimal(r.get("item_image_focus_x")));
        dto.setImageFocusY(decimal(r.get("item_image_focus_y")));
        dto.setImageScale(decimal(r.get("item_image_scale")));
        return dto;
    }

    static String str(Object value) {
        return value == null ? null : value.toString();
    }

    /** UUID nativo vem como UUID no Postgres e byte[16] no H2. */
    static UUID uuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes && bytes.length == 16) {
            long high = 0;
            long low = 0;
            for (int i = 0; i < 8; i++) {
                high = (high << 8) | (bytes[i] & 0xFFL);
            }
            for (int i = 8; i < 16; i++) {
                low = (low << 8) | (bytes[i] & 0xFFL);
            }
            return new UUID(high, low);
        }
        return UUID.fromString(value.toString());
    }

    static Long num(Object value) {
        return value == null ? null : ((Number) value).longValue();
    }

    static Integer integer(Object value) {
        return value == null ? null : ((Number) value).intValue();
    }

    static Double dbl(Object value) {
        return value == null ? null : ((Number) value).doubleValue();
    }

    /** numeric vem como BigDecimal no Postgres e no H2; outros Number são convertidos. */
    static BigDecimal decimal(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof BigDecimal big) {
            return big;
        }
        return new BigDecimal(value.toString());
    }

    static Boolean bool(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Boolean b) {
            return b;
        }
        return ((Number) value).intValue() != 0;
    }
}
