package com.myportfy.portfolio.application;

import com.myportfy.media.application.ImageDelivery;
import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.PortfolioQueryRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Template persistido -> payload de leitura do editor/público. */
@Component
class PortfolioTemplateMapper {

    private final PortfolioQueryRepository queries;

    PortfolioTemplateMapper(PortfolioQueryRepository queries) {
        this.queries = queries;
    }

    PortfolioItemResponse toItemResponse(
            SectionType type, PortfolioItem item, Map<Long, PortfolioQueryRepository.FeaturedPost> featured) {
        if (type == SectionType.POSTS) {
            if (item.getPostId() == null) return null;
            PortfolioQueryRepository.FeaturedPost post = featured.get(item.getPostId());
            if (post == null) return null;
            // Trecho e o content do post (sem campo description).
            // Post destacado é miniatura de grade (#1093).
            PortfolioItemResponse dto = new PortfolioItemResponse(
                    post.title(),
                    null,
                    post.content(),
                    ImageDelivery.derive(post.imageUrl(), ImageDelivery.Surface.PORTFOLIO_THUMBNAIL),
                    null,
                    item.getSortOrder());
            dto.setPostId(post.id());
            dto.setPostPublicId(post.publicId());
            dto.setReactionCount(post.reactionCount());
            dto.setCommentCount(post.commentCount());
            return dto;
        }
        PortfolioItemResponse dto = new PortfolioItemResponse(
                item.getTitle(),
                item.getSubtitle(),
                item.getDescription(),
                // Derivada por tipo de bloco (#1093): imagem principal
                // no bloco IMAGE, miniatura de grade nos demais.
                ImageDelivery.derive(
                        item.getImageUrl(),
                        "IMAGE".equals(item.getKind())
                                ? ImageDelivery.Surface.PORTFOLIO_MAIN
                                : ImageDelivery.Surface.PORTFOLIO_THUMBNAIL),
                item.getLinkUrl(),
                item.getSortOrder());
        dto.setIcon(item.getIcon());
        dto.setKind(item.getKind());
        dto.setImageFocusX(item.getImageFocusX());
        dto.setImageFocusY(item.getImageFocusY());
        dto.setImageScale(item.getImageScale());
        return dto;
    }

    PortfolioResponse toResponse(Template template) {
        // Destaques de publicações resolvidos numa projeção em lote
        // (1 query), nunca um findById por item.
        List<Long> featuredIds = template.getSections().stream()
                .filter(section -> section.getType() == SectionType.POSTS)
                .flatMap(section -> section.getItems().stream())
                .map(PortfolioItem::getPostId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        Map<Long, PortfolioQueryRepository.FeaturedPost> featured = queries.featuredPosts(featuredIds);
        List<PortfolioSectionResponse> sections = template.getSections().stream()
                .sorted(Comparator.comparing(
                        PortfolioSection::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(section -> new PortfolioSectionResponse(
                        section.getType(),
                        section.getTitle(),
                        section.getText(),
                        section.getVisible() == null || section.getVisible(),
                        section.getSortOrder(),
                        section.getItemLayout(),
                        section.getItemBackgroundColor(),
                        section.getItemTextColor(),
                        section.getItemBorderColor(),
                        section.getItemSize(),
                        section.getItemSpacing(),
                        section.getSocialDisplay(),
                        section.getTextAlignment(),
                        section.getTitleAlignment(),
                        section.getTitleWidthPercent(),
                        section.getTextWidthPercent(),
                        section.getItems().stream()
                                .sorted(Comparator.comparing(
                                        PortfolioItem::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                                .map(item -> toItemResponse(section.getType(), item, featured))
                                .filter(java.util.Objects::nonNull)
                                .toList()))
                .toList();

        return new PortfolioResponse(
                template.getPublicId(),
                template.getOwner() != null ? template.getOwner().getUsername() : null,
                template.getDisplayName(),
                template.getHeadline(),
                template.getBio(),
                template.getPhotoUrl(),
                template.getAccentColor(),
                template.getHeadingFont(),
                template.getBodyFont(),
                template.getBackgroundColor(),
                template.getTextColor(),
                template.getHeadingColor(),
                template.getButtonColor(),
                template.getButtonTextColor(),
                template.getLogoColor(),
                template.getLogoText(),
                template.getLogoImageUrl(),
                template.getLogoImageAlt(),
                template.getLogoImageHeight(),
                template.getLogoAlignment(),
                template.getCtaText(),
                template.getNavProjectsLabel(),
                template.getNavPostsLabel(),
                template.getNavAboutLabel(),
                template.getNavContactLabel(),
                template.getShowNavbar(),
                template.getHeroAlignment(),
                template.getContainerWidth(),
                template.getSectionSpacing(),
                template.getBorderRadius(),
                template.getButtonStyle(),
                template.getPhotoZoom(),
                template.getPhotoPositionX(),
                template.getPhotoPositionY(),
                template.getPhotoSize(),
                template.getPhotoShape(),
                template.getPhotoRotation(),
                sections);
    }
}
