package com.myportfy.account.infrastructure;

import com.myportfy.account.domain.ConfirmationToken;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ConfirmationTokenRepository extends JpaRepository<ConfirmationToken, Long> {
    /** Busca pelo hash SHA-256 do token: o valor cru nunca vai ao banco (#1119). */
    Optional<ConfirmationToken> findByTokenHash(String tokenHash);

    /** Invalida os demais tokens pendentes do usuário (uso único real). */
    // clearAutomatically: o update em massa não passa pelo contexto de
    // persistência; sem limpar, um token já carregado continuaria
    // parecendo pendente (confirmedAt null) numa leitura seguinte.
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update _ConfirmationToken t set t.confirmedAt = :now "
            + "where t.user.id = :userId and t.confirmedAt is null and t.id <> :exceptId "
            + "and t.purpose = com.myportfy.account.domain.TokenPurpose.PASSWORD_RESET")
    int invalidatePendingForUser(
            @Param("userId") Long userId, @Param("exceptId") Long exceptId, @Param("now") LocalDateTime now);

    /**
     * Invalida os pendentes de uma finalidade do usuário (#1057):
     * reiniciar ou concluir a troca de e-mail mata os links já
     * enviados daquela finalidade, e concluir a troca mata
     * também os de confirmação de conta ainda pendentes.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update _ConfirmationToken t set t.confirmedAt = :now "
            + "where t.user.id = :userId and t.confirmedAt is null and t.id <> :exceptId "
            + "and t.purpose = :purpose")
    int invalidatePendingByPurpose(
            @Param("userId") Long userId,
            @Param("purpose") com.myportfy.account.domain.TokenPurpose purpose,
            @Param("exceptId") Long exceptId,
            @Param("now") LocalDateTime now);

    /** Existe token pendente e vigente da finalidade para o usuário? (#1057) */
    boolean existsByUserIdAndPurposeAndConfirmedAtIsNullAndExpiresAtAfter(
            Long userId, com.myportfy.account.domain.TokenPurpose purpose, LocalDateTime now);

    /**
     * Tokens de reativacao nao tem usuario (a conta esta desativada):
     * a invalidacao dos pendentes casa pelo e-mail do token (#763).
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update _ConfirmationToken t set t.confirmedAt = :now "
            + "where t.userEmail = :email and t.confirmedAt is null and t.id <> :exceptId "
            + "and t.purpose = com.myportfy.account.domain.TokenPurpose.ACCOUNT_REACTIVATION")
    int invalidatePendingReactivationForEmail(
            @Param("email") String email, @Param("exceptId") Long exceptId, @Param("now") LocalDateTime now);
}
