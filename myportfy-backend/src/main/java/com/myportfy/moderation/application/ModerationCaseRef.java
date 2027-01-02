package com.myportfy.moderation.application;

import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.shared.domain.InteractionException;
import java.util.Optional;
import java.util.UUID;

/**
 * Endereço público do caso nas rotas da fila (#1117): resolve a
 * referência da URL para o id interno. Referência que não é UUID,
 * ou UUID sem caso, responde o mesmo 404 — id sequencial não
 * endereça mais caso nenhum, como na retirada da denúncia (#757).
 */
final class ModerationCaseRef {

    private ModerationCaseRef() {}

    static long resolve(ModerationCaseQueries caseQueries, String ref) {
        return parse(ref)
                .flatMap(caseQueries::caseIdByPublicId)
                .orElseThrow(() -> InteractionException.notFound("CASE_NOT_FOUND", "Caso não encontrado."));
    }

    private static Optional<UUID> parse(String ref) {
        if (ref == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(ref));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
