package com.myportfy.account.application;

import com.myportfy.account.infrastructure.UserRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Expurgo da exclusao (#763): passados os 30 dias da janela de
 * retorno, a conta desativada e anonimizada em lote — username,
 * e-mail e vinculo OAuth liberados, dados pessoais apagados. O
 * publicId fica como ancora (comentarios em posts de outros seguem
 * atribuidos a conta anonimizada). Idempotente: o marcador
 * removido- tira a conta dos candidatos.
 */
@Service
@Slf4j
public class PurgeExpiredAccounts {

    private static final int BATCH_SIZE = 100;
    private static final String UNUSABLE_PASSWORD = "!purged-no-login!";

    private final UserRepository userRepository;

    public PurgeExpiredAccounts(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public int purge() {
        LocalDateTime cutoff = LocalDateTime.now().minusDays(UserService.REACTIVATION_WINDOW_DAYS);
        List<Object[]> candidates = userRepository.findPurgeCandidates(cutoff, BATCH_SIZE);
        for (Object[] row : candidates) {
            Long id = ((Number) row[0]).longValue();
            UUID publicId = toUuid(row[1]);
            String shortId = publicId.toString().substring(0, 8);
            userRepository.deleteExternalIdentitiesByUserId(id);
            userRepository.deleteFollowsByUserId(id);
            userRepository.deletePortfolioTemplateSectionsByOwnerId(id);
            userRepository.deletePortfolioTemplateByUserId(id);
            userRepository.deletePortfolioPresetsByOwnerId(id);
            userRepository.anonymizeById(id, "removido-" + shortId, publicId + "@excluido.invalid", UNUSABLE_PASSWORD);
            log.info("Purged account id {} after the reactivation window", id);
        }
        return candidates.size();
    }

    /** H2 devolve UUID de query nativa como byte[16]; o Postgres, como UUID. */
    private UUID toUuid(Object value) {
        if (value instanceof UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes) {
            java.nio.ByteBuffer buffer = java.nio.ByteBuffer.wrap(bytes);
            return new UUID(buffer.getLong(), buffer.getLong());
        }
        return UUID.fromString(value.toString());
    }
}
