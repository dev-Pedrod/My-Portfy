package com.myportfy.portfolio.application;

import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.RichTextSanitizer;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.shared.domain.InteractionException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** Aplica o payload salvo do editor sobre o template persistido. */
@Component
class PortfolioContentApplier {

    private final PostRepository postRepository;

    PortfolioContentApplier(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    void applyContent(Template template, PortfolioResponse dto) {
        template.setDisplayName(dto.getDisplayName());
        template.setHeadline(dto.getHeadline());
        template.setBio(sanitizeRich(dto.getBio(), 2000, "A bio deve ter no máximo 2000 caracteres."));
        template.setPhotoUrl(dto.getPhotoUrl());
        template.setAccentColor(dto.getAccentColor() != null ? dto.getAccentColor() : "#5CEBAE");
        template.setHeadingFont(dto.getHeadingFont() != null ? dto.getHeadingFont() : "Montserrat");
        template.setBodyFont(dto.getBodyFont() != null ? dto.getBodyFont() : "Open Sans");
        template.setBackgroundColor(PortfolioDefaults.blankToNull(dto.getBackgroundColor()));
        template.setTextColor(PortfolioDefaults.blankToNull(dto.getTextColor()));
        template.setHeadingColor(PortfolioDefaults.blankToNull(dto.getHeadingColor()));
        template.setButtonColor(PortfolioDefaults.blankToNull(dto.getButtonColor()));
        template.setButtonTextColor(PortfolioDefaults.blankToNull(dto.getButtonTextColor()));
        template.setLogoColor(PortfolioDefaults.blankToNull(dto.getLogoColor()));
        template.setLogoText(PortfolioDefaults.blankToNull(dto.getLogoText()));
        template.setLogoImageUrl(PortfolioDefaults.blankToNull(dto.getLogoImageUrl()));
        template.setLogoImageAlt(PortfolioDefaults.blankToNull(dto.getLogoImageAlt()));
        template.setLogoImageHeight(dto.getLogoImageHeight());
        template.setLogoAlignment(PortfolioDefaults.blankToNull(dto.getLogoAlignment()));
        template.setCtaText(PortfolioDefaults.blankToNull(dto.getCtaText()));
        template.setNavProjectsLabel(PortfolioDefaults.blankToNull(dto.getNavProjectsLabel()));
        template.setNavPostsLabel(PortfolioDefaults.blankToNull(dto.getNavPostsLabel()));
        template.setNavAboutLabel(PortfolioDefaults.blankToNull(dto.getNavAboutLabel()));
        template.setNavContactLabel(PortfolioDefaults.blankToNull(dto.getNavContactLabel()));
        template.setShowNavbar(dto.getShowNavbar());
        template.setHeroAlignment(PortfolioDefaults.blankToNull(dto.getHeroAlignment()));
        template.setContainerWidth(PortfolioDefaults.blankToNull(dto.getContainerWidth()));
        template.setSectionSpacing(PortfolioDefaults.blankToNull(dto.getSectionSpacing()));
        template.setBorderRadius(PortfolioDefaults.blankToNull(dto.getBorderRadius()));
        template.setButtonStyle(PortfolioDefaults.blankToNull(dto.getButtonStyle()));
        template.setPhotoZoom(dto.getPhotoZoom());
        template.setPhotoPositionX(dto.getPhotoPositionX());
        template.setPhotoPositionY(dto.getPhotoPositionY());
        template.setPhotoSize(dto.getPhotoSize());
        template.setPhotoShape(PortfolioDefaults.blankToNull(dto.getPhotoShape()));
        template.setPhotoRotation(dto.getPhotoRotation());

        List<PortfolioSectionResponse> sectionResponses = dto.getSections() != null ? dto.getSections() : List.of();
        List<PortfolioSection> sections = new ArrayList<>();
        for (int i = 0; i < sectionResponses.size(); i++) {
            PortfolioSectionResponse sectionResponse = sectionResponses.get(i);
            PortfolioSection section = new PortfolioSection(
                    sectionResponse.getType(),
                    sectionResponse.getTitle(),
                    // Mesmo tratamento da bio/descrição: texto rico
                    // (rich:v1:) só entra sanitizado, nunca HTML cru
                    // via API direta; texto puro legado passa intacto.
                    sectionResponse.getText() == null ? null : RichTextSanitizer.sanitize(sectionResponse.getText()),
                    sectionResponse.getVisible() == null || sectionResponse.getVisible(),
                    sectionResponse.getSortOrder() != null ? sectionResponse.getSortOrder() : i);
            section.setTemplate(template);
            section.setItemLayout(PortfolioDefaults.blankToNull(sectionResponse.getItemLayout()));
            section.setItemBackgroundColor(PortfolioDefaults.blankToNull(sectionResponse.getItemBackgroundColor()));
            section.setItemTextColor(PortfolioDefaults.blankToNull(sectionResponse.getItemTextColor()));
            section.setItemBorderColor(PortfolioDefaults.blankToNull(sectionResponse.getItemBorderColor()));
            section.setItemSize(PortfolioDefaults.blankToNull(sectionResponse.getItemSize()));
            section.setItemSpacing(PortfolioDefaults.blankToNull(sectionResponse.getItemSpacing()));
            section.setSocialDisplay(PortfolioDefaults.blankToNull(sectionResponse.getSocialDisplay()));
            section.setTextAlignment(PortfolioDefaults.blankToNull(sectionResponse.getTextAlignment()));
            section.setTitleAlignment(PortfolioDefaults.blankToNull(sectionResponse.getTitleAlignment()));
            section.setTitleWidthPercent(sectionResponse.getTitleWidthPercent());
            section.setTextWidthPercent(sectionResponse.getTextWidthPercent());
            List<PortfolioItemResponse> itemResponses =
                    sectionResponse.getItems() != null ? sectionResponse.getItems() : List.of();
            if (sectionResponse.getType() == SectionType.POSTS) {
                // A escrita chega pelo publicId (#569): resolve para o
                // id interno que o documento guarda. PublicId
                // desconhecido fica sem postId e a validação recusa.
                for (PortfolioItemResponse item : itemResponses) {
                    // O id interno vem SEMPRE do publicId (#592): um
                    // postId numérico no corpo é ignorado, nunca usado.
                    item.setPostId(null);
                    if (item.getPostPublicId() != null) {
                        postRepository
                                .findByPublicId(item.getPostPublicId())
                                .ifPresent(post -> item.setPostId(post.getId()));
                    }
                }
                validateFeaturedPosts(template, itemResponses);
            }
            boolean postsSection = sectionResponse.getType() == SectionType.POSTS;
            for (int j = 0; j < itemResponses.size(); j++) {
                PortfolioItemResponse itemResponse = itemResponses.get(j);
                // POSTS guarda só o postId: título/descrição/imagem são
                // derivados do post atual na leitura, nunca uma cópia
                // que envelhece (e estoura limite de item ao salvar).
                section.getItems()
                        .add(new PortfolioItem(
                                postsSection ? null : itemResponse.getTitle(),
                                postsSection ? null : itemResponse.getSubtitle(),
                                postsSection
                                        ? null
                                        : sanitizeRich(
                                                itemResponse.getDescription(),
                                                1000,
                                                "A descrição do item deve ter no máximo 1000 caracteres."),
                                postsSection ? null : itemResponse.getImageUrl(),
                                postsSection ? null : itemResponse.getLinkUrl(),
                                itemResponse.getSortOrder() != null ? itemResponse.getSortOrder() : j,
                                postsSection ? itemResponse.getPostId() : null,
                                postsSection ? null : PortfolioDefaults.blankToNull(itemResponse.getIcon()),
                                postsSection ? null : PortfolioDefaults.blankToNull(itemResponse.getKind()),
                                cropOrDefault(itemResponse.getImageFocusX(), PortfolioItem.DEFAULT_FOCUS),
                                cropOrDefault(itemResponse.getImageFocusY(), PortfolioItem.DEFAULT_FOCUS),
                                cropOrDefault(itemResponse.getImageScale(), PortfolioItem.DEFAULT_SCALE)));
            }
            sections.add(section);
        }
        template.getSections().clear();
        template.getSections().addAll(sections);
    }

    /** Ajuste de recorte ausente (item legado) cai no padrão do cover centrado. */
    private static BigDecimal cropOrDefault(BigDecimal value, BigDecimal fallback) {
        return value != null ? value : fallback;
    }

    /** Sanitiza texto rico e aplica o limite sobre o texto puro. */
    private String sanitizeRich(String value, int maxPlainLength, String message) {
        if (value == null) {
            return null;
        }
        String sanitized = RichTextSanitizer.sanitize(value);
        if (RichTextSanitizer.plainLength(sanitized) > maxPlainLength) {
            throw InteractionException.unprocessable("RICH_TEXT_LENGTH", message);
        }
        return sanitized;
    }

    /** Máximo de posts destacados na seção Publicações. */
    static final int MAX_FEATURED_POSTS = 6;

    /**
     * Posts destacados precisam existir, ser do dono do portfólio,
     * não repetir e respeitar o limite da seção.
     */
    private void validateFeaturedPosts(Template template, List<PortfolioItemResponse> itemResponses) {
        if (itemResponses.size() > MAX_FEATURED_POSTS) {
            throw InteractionException.unprocessable(
                    "FEATURED_POSTS_LIMIT",
                    "A seção de publicações aceita no máximo " + MAX_FEATURED_POSTS + " posts.");
        }
        java.util.Set<Long> seen = new java.util.HashSet<>();
        for (PortfolioItemResponse item : itemResponses) {
            Long postId = item.getPostId();
            if (postId == null || !seen.add(postId)) {
                throw InteractionException.unprocessable(
                        "FEATURED_POST_INVALID", "Selecione posts válidos, sem repetir, para a seção de publicações.");
            }
            Post post = postRepository
                    .findById(postId)
                    .orElseThrow(() -> InteractionException.unprocessable(
                            "FEATURED_POST_INVALID", "Um dos posts selecionados não existe mais."));
            if (post.getAuthor() == null
                    || template.getOwner() == null
                    || !post.getAuthor().getId().equals(template.getOwner().getId())) {
                throw InteractionException.unprocessable(
                        "FEATURED_POST_NOT_OWNED", "Só é possível destacar as suas próprias publicações.");
            }
        }
    }

    /** Conteúdo de exemplo genérico, a partir dos dados do próprio usuário. */
}
