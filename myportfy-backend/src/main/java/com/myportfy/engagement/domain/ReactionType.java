package com.myportfy.engagement.domain;

import java.util.Collection;
import java.util.List;

/** Tipos de reação do feed; um por usuário/post (trocar substitui). */
public enum ReactionType {
    LIGHTNING,
    LIKE,
    CLAP,
    IDEA,
    FUNNY;

    /** Ordem da bandeja de reações, a mesma usada nas leituras do feed. */
    private static final List<ReactionType> TRAY_ORDER = List.of(LIKE, LIGHTNING, CLAP, IDEA, FUNNY);

    /** Tipos presentes, sem duplicar e na ordem da bandeja. */
    public static List<ReactionType> inTrayOrder(Collection<ReactionType> present) {
        return TRAY_ORDER.stream().filter(present::contains).toList();
    }
}
