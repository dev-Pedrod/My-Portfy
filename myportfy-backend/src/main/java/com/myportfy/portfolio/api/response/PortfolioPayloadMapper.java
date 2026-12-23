package com.myportfy.portfolio.api.response;

import com.myportfy.portfolio.api.request.NavbarRequest;
import com.myportfy.portfolio.api.request.PortfolioItemRequest;
import com.myportfy.portfolio.api.request.PortfolioPresetRequest;
import com.myportfy.portfolio.api.request.PortfolioRequest;
import com.myportfy.portfolio.api.request.PortfolioSectionRequest;
import com.myportfy.portfolio.domain.Navbar;

/** Payload de entrada do editor -> payload de leitura (mesmo contrato JSON). */
public final class PortfolioPayloadMapper {

    private PortfolioPayloadMapper() {}

    public static PortfolioResponse toResponse(PortfolioRequest request) {
        if (request == null) return null;
        PortfolioResponse response = new PortfolioResponse();
        response.setId(request.getId());
        response.setUsername(request.getUsername());
        response.setDisplayName(request.getDisplayName());
        response.setHeadline(request.getHeadline());
        response.setBio(request.getBio());
        response.setPhotoUrl(request.getPhotoUrl());
        response.setAccentColor(request.getAccentColor());
        response.setHeadingFont(request.getHeadingFont());
        response.setBodyFont(request.getBodyFont());
        response.setBackgroundColor(request.getBackgroundColor());
        response.setTextColor(request.getTextColor());
        response.setHeadingColor(request.getHeadingColor());
        response.setButtonColor(request.getButtonColor());
        response.setButtonTextColor(request.getButtonTextColor());
        response.setLogoColor(request.getLogoColor());
        response.setLogoText(request.getLogoText());
        response.setLogoImageUrl(request.getLogoImageUrl());
        response.setLogoImageAlt(request.getLogoImageAlt());
        response.setLogoImageHeight(request.getLogoImageHeight());
        response.setLogoAlignment(request.getLogoAlignment());
        response.setCtaText(request.getCtaText());
        response.setNavProjectsLabel(request.getNavProjectsLabel());
        response.setNavPostsLabel(request.getNavPostsLabel());
        response.setNavAboutLabel(request.getNavAboutLabel());
        response.setNavContactLabel(request.getNavContactLabel());
        response.setShowNavbar(request.getShowNavbar());
        response.setHeroAlignment(request.getHeroAlignment());
        response.setContainerWidth(request.getContainerWidth());
        response.setSectionSpacing(request.getSectionSpacing());
        response.setBorderRadius(request.getBorderRadius());
        response.setButtonStyle(request.getButtonStyle());
        response.setPhotoZoom(request.getPhotoZoom());
        response.setPhotoPositionX(request.getPhotoPositionX());
        response.setPhotoPositionY(request.getPhotoPositionY());
        response.setPhotoSize(request.getPhotoSize());
        response.setPhotoShape(request.getPhotoShape());
        response.setPhotoRotation(request.getPhotoRotation());
        response.setFollowerCount(request.getFollowerCount());
        response.setFollowingCount(request.getFollowingCount());
        response.setFollowedByMe(request.getFollowedByMe());
        response.setMutedByMe(request.getMutedByMe());
        response.setBlockedByMe(request.getBlockedByMe());
        response.setSections(
                request.getSections() == null
                        ? null
                        : request.getSections().stream()
                                .map(PortfolioPayloadMapper::toResponse)
                                .toList());
        return response;
    }

    public static PortfolioSectionResponse toResponse(PortfolioSectionRequest request) {
        if (request == null) return null;
        PortfolioSectionResponse response = new PortfolioSectionResponse();
        response.setId(request.getId());
        response.setType(request.getType());
        response.setTitle(request.getTitle());
        response.setText(request.getText());
        response.setVisible(request.getVisible());
        response.setSortOrder(request.getSortOrder());
        response.setItemLayout(request.getItemLayout());
        response.setItemBackgroundColor(request.getItemBackgroundColor());
        response.setItemTextColor(request.getItemTextColor());
        response.setItemBorderColor(request.getItemBorderColor());
        response.setItemSize(request.getItemSize());
        response.setItemSpacing(request.getItemSpacing());
        response.setSocialDisplay(request.getSocialDisplay());
        response.setTextAlignment(request.getTextAlignment());
        response.setTitleAlignment(request.getTitleAlignment());
        response.setTitleWidthPercent(request.getTitleWidthPercent());
        response.setTextWidthPercent(request.getTextWidthPercent());
        response.setItems(
                request.getItems() == null
                        ? null
                        : request.getItems().stream()
                                .map(PortfolioPayloadMapper::toResponse)
                                .toList());
        return response;
    }

    public static PortfolioItemResponse toResponse(PortfolioItemRequest request) {
        if (request == null) return null;
        PortfolioItemResponse response = new PortfolioItemResponse();
        response.setTitle(request.getTitle());
        response.setSubtitle(request.getSubtitle());
        response.setDescription(request.getDescription());
        response.setImageUrl(request.getImageUrl());
        response.setLinkUrl(request.getLinkUrl());
        response.setSortOrder(request.getSortOrder());
        response.setPostId(request.getPostId());
        response.setReactionCount(request.getReactionCount());
        response.setCommentCount(request.getCommentCount());
        response.setIcon(request.getIcon());
        response.setKind(request.getKind());
        response.setImageFocusX(request.getImageFocusX());
        response.setImageFocusY(request.getImageFocusY());
        response.setImageScale(request.getImageScale());
        return response;
    }

    public static PortfolioPresetResponse toResponse(PortfolioPresetRequest request) {
        if (request == null) return null;
        PortfolioPresetResponse response = new PortfolioPresetResponse();
        response.setId(request.getId());
        response.setName(request.getName());
        response.setSection(toResponse(request.getSection()));
        return response;
    }

    public static Navbar toNavbar(NavbarRequest request) {
        if (request == null) return null;
        Navbar navbar = new Navbar();
        navbar.setBackground(request.getBackground());
        navbar.setHasBackground(request.getHasBackground());
        navbar.setShadow(request.getShadow());
        navbar.setNavJustifyContent(request.getNavJustifyContent());
        navbar.setBorder(request.getBorder());
        navbar.setNavTextColor(request.getNavTextColor());
        navbar.setLinkBorderColor(request.getLinkBorderColor());
        navbar.setLinkBold(request.getLinkBold());
        navbar.setLinkItalic(request.getLinkItalic());
        navbar.setLinkFont(request.getLinkFont());
        navbar.setLinkSize(request.getLinkSize());
        navbar.setLogoImg(request.getLogoImg());
        navbar.setLogoText(request.getLogoText());
        navbar.setLogoFont(request.getLogoFont());
        navbar.setLogoBold(request.getLogoBold());
        navbar.setLogoItalic(request.getLogoItalic());
        navbar.setLogoColor(request.getLogoColor());
        navbar.setLogoSize(request.getLogoSize());
        return navbar;
    }
}
