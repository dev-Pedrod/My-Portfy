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

    /**
     * Estado após silenciar/dessilenciar, para o front reconciliar:
     * só o booleano — quem chamou já sabe o username, e a expiração
     * do silêncio só é exibida na lista de silenciados (#926).
     */
    public record MuteState(boolean mutedByMe) {}

    /** Estado após bloquear/desbloquear, para o front reconciliar. */
    public record BlockState(boolean blockedByMe) {}

    /** Pessoa da lista de silenciados/bloqueados das configurações. */
    public record BlockMuteUserResponse(
            java.util.UUID publicId,
            @com.fasterxml.jackson.annotation.JsonIgnore Long id,
            String username,
            String fullName,
            String profilePictureURL,
            String gender,
            String avatarChoice,
            // Fonte interna do cursor keyset, como o id acima: a
            // tela não exibe a data e ela não sai da API (#926).
            @com.fasterxml.jackson.annotation.JsonIgnore Instant since,
            Instant muteExpiresAt) {}

    /** Página keyset sem COUNT: nextCursor null = acabou. */
    public record BlockMutePage(List<BlockMuteUserResponse> items, String nextCursor) {}
}
