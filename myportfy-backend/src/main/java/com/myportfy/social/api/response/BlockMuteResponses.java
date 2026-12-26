package com.myportfy.social.api.response;

import java.time.Instant;
import java.util.List;

/**
 * Respostas de bloquear/silenciar: só dado público do alvo e o estado de
 * quem olha (nunca o estado inverso — silêncio é invisível para o
 * silenciado e o bloqueio não é anunciado ao bloqueado).
 */
public final class BlockMuteResponses {
    private BlockMuteResponses() {}

    /** Estado após silenciar/dessilenciar, para o front reconciliar. */
    public record MuteState(String username, boolean mutedByMe, Instant muteExpiresAt) {}

    /** Estado após bloquear/desbloquear, para o front reconciliar. */
    public record BlockState(String username, boolean blockedByMe) {}

    /** Pessoa da lista de silenciados/bloqueados das configurações. */
    public record BlockMuteUserResponse(
            java.util.UUID publicId,
            @com.fasterxml.jackson.annotation.JsonIgnore Long id,
            String username,
            String fullName,
            String profilePictureURL,
            String gender,
            Instant since,
            Instant muteExpiresAt) {}

    /** Página keyset sem COUNT: nextCursor null = acabou. */
    public record BlockMutePage(List<BlockMuteUserResponse> items, String nextCursor) {}
}
