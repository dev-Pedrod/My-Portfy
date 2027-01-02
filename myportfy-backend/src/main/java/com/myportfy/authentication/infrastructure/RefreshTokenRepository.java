package com.myportfy.authentication.infrastructure;

import com.myportfy.authentication.domain.RefreshToken;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    /** Lock pessimista: duas rotacoes simultaneas do mesmo token serializam. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from RefreshToken t join fetch t.user where t.tokenHash = :hash")
    Optional<RefreshToken> findByTokenHashForUpdate(@Param("hash") String hash);

    /**
     * O token existe e o dono esta desativado? (#859) Nativo pelo mesmo
     * motivo das consultas de conta desativada do UserRepository: o
     * join fetch acima carrega o usuario sob a @SQLRestriction dele
     * (disabled_at is null), entao o token de conta desativada some da
     * busca por hash — sem esta leitura, a recusa dele seria registrada
     * como token desconhecido. Vazio = hash inexistente; true = dono
     * desativado; false = token existe com dono ativo.
     */
    @Query(
            value = "select u.disabled_at is not null from refresh_token t"
                    + " join _user u on u.id = t.user_id where t.token_hash = :hash",
            nativeQuery = true)
    Optional<Boolean> findTokenOwnerDisabled(@Param("hash") String hash);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :now where t.familyId = :familyId and t.revokedAt is null")
    int revokeFamily(@Param("familyId") String familyId, @Param("now") LocalDateTime now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :now where t.user.id = :userId and t.revokedAt is null")
    int revokeAllForUser(@Param("userId") Long userId, @Param("now") LocalDateTime now);

    /**
     * Apaga tokens mortos alem da retencao: expirados, substituidos ou
     * revogados antes do corte. Token ativo (nao substituido, nao
     * revogado, nao expirado) nunca entra; substituido recente fica
     * para a deteccao de reuso continuar enxergando a replay.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(
            """
            delete from RefreshToken t
            where t.expiresAt < :cutoff
               or (t.replacedAt is not null and t.replacedAt < :cutoff)
               or (t.revokedAt is not null and t.revokedAt < :cutoff)
            """)
    int deleteDeadBefore(@Param("cutoff") LocalDateTime cutoff);
}
