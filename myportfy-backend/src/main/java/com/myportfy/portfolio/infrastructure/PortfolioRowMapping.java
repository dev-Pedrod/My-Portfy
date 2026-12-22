package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.domain.SectionType;

/** Linha nativa da projeção do portfólio -> payload de leitura. */
final class PortfolioRowMapping {

    private PortfolioRowMapping() {}

    static PortfolioResponse header(Object[] r) {
        PortfolioResponse dto = new PortfolioResponse();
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

    static PortfolioItemResponse item(SectionType type, Object[] r) {
        boolean hasItem = r[14] != null
                || r[15] != null
                || r[16] != null
                || r[17] != null
                || r[18] != null
                || r[19] != null
                || r[20] != null
                || r[21] != null
                || r[27] != null;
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
            PortfolioItemResponse dto =
                    new PortfolioItemResponse(str(r[22]), null, str(r[23]), str(r[24]), null, integer(r[19]));
            dto.setPostId(num(r[20]));
            dto.setReactionCount(integer(r[25]));
            dto.setCommentCount(integer(r[26]));
            return dto;
        }
        PortfolioItemResponse dto =
                new PortfolioItemResponse(str(r[14]), str(r[15]), str(r[16]), str(r[17]), str(r[18]), integer(r[19]));
        dto.setIcon(str(r[21]));
        dto.setKind(str(r[27]));
        return dto;
    }

    static String str(Object value) {
        return value == null ? null : value.toString();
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
