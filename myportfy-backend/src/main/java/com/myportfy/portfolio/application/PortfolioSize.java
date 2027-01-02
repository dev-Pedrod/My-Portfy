package com.myportfy.portfolio.application;

import com.myportfy.portfolio.api.response.PortfolioResponse;

/** Tamanho textual do portfólio para a cota de conteúdo. */
final class PortfolioSize {

    private PortfolioSize() {}

    static long portfolioChars(PortfolioResponse dto) {
        if (dto == null) return 0;
        long n = len(dto.getDisplayName()) + len(dto.getHeadline()) + len(dto.getBio());
        if (dto.getSections() != null)
            for (var s : dto.getSections()) {
                n += len(s.getTitle()) + len(s.getText());
                if (s.getItems() != null)
                    for (var i : s.getItems())
                        n += len(i.getTitle())
                                + len(i.getSubtitle())
                                + len(i.getDescription())
                                + len(i.getImageUrl())
                                + len(i.getLinkUrl());
            }
        return n;
    }

    private static long len(String s) {
        return s == null ? 0 : s.length();
    }
}
