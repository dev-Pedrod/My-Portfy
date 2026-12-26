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
    Optional<ConfirmationToken> findByToken(String token);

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
