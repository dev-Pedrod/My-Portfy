package com.myportfy.portfolio.application;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Component;

/** Template persistido -> payload de leitura do editor/público. */
@Component
class PortfolioTemplateMapper {

    private final PostRepository postRepository;

    PortfolioTemplateMapper(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    PortfolioItemResponse toItemResponse(SectionType type, PortfolioItem item) {
        if (type == SectionType.POSTS) {
            if (item.getPostId() == null) return null;
            Post post = postRepository.findById(item.getPostId()).orElse(null);
            if (post == null) return null;
            // Trecho e o content do post (sem campo description).
            PortfolioItemResponse dto = new PortfolioItemResponse(
                    post.getTitle(), null, post.getContent(), post.getImageURL(), null, item.getSortOrder());
            dto.setPostId(post.getId());
            dto.setPostPublicId(post.getPublicId());
            dto.setReactionCount(post.getReactionCount());
            dto.setCommentCount(post.getCommentCount());
            return dto;
        }
        PortfolioItemResponse dto = new PortfolioItemResponse(
                item.getTitle(),
                item.getSubtitle(),
                item.getDescription(),
                item.getImageUrl(),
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
        List<PortfolioSectionResponse> sections = template.getSections().stream()
                .sorted(Comparator.comparing(
                        PortfolioSection::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(section -> new PortfolioSectionResponse(
                        section.getId(),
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
                                .map(item -> toItemResponse(section.getType(), item))
                                .filter(java.util.Objects::nonNull)
                                .toList()))
                .toList();

        return new PortfolioResponse(
                template.getId(),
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
                null,
                null,
                null,
                null,
                null,
                sections);
    }
}
