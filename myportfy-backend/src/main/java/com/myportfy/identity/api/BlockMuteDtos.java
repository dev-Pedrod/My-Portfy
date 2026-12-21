package com.myportfy.identity.api;

import java.time.Instant;
import java.util.List;

/**
 * DTOs de bloquear/silenciar: só dado público do alvo e o estado de
 * quem olha (nunca o estado inverso — silêncio é invisível para o
 * silenciado e o bloqueio não é anunciado ao bloqueado).
 */
public final class BlockMuteDtos {
    private BlockMuteDtos() {
    }

    /** Duração do silêncio; ausente no corpo = permanente. */
    public enum MuteDuration {
        SEVEN_DAYS(7),
        THIRTY_DAYS(30),
        PERMANENT(null);

        private final Integer days;

        MuteDuration(Integer days) {
            this.days = days;
        }

        public Integer days() {
            return days;
        }
    }

    public record MuteRequest(MuteDuration duration) {
    }

    /** Estado após silenciar/dessilenciar, para o front reconciliar. */
    public record MuteState(String username, boolean mutedByMe,
                            Instant muteExpiresAt) {
    }

    /** Estado após bloquear/desbloquear, para o front reconciliar. */
    public record BlockState(String username, boolean blockedByMe) {
    }

    /** Pessoa da lista de silenciados/bloqueados das configurações. */
    public record BlockMuteUserDto(Long id, String username, String fullName,
                                   String profilePictureURL, String gender,
                                   Instant since, Instant muteExpiresAt) {
    }

    /** Página keyset sem COUNT: nextCursor null = acabou. */
    public record BlockMutePage(List<BlockMuteUserDto> items,
                                String nextCursor) {
    }
}
