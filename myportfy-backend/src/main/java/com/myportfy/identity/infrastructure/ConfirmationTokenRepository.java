package com.myportfy.identity.infrastructure;

import com.myportfy.identity.domain.ConfirmationToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

import java.util.Optional;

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
            + "and t.purpose in (com.myportfy.identity.domain.TokenPurpose.PASSWORD_RESET, "
            + "com.myportfy.identity.domain.TokenPurpose.PASSWORD_UPDATE)")
    int invalidatePendingForUser(@Param("userId") Long userId,
                                 @Param("exceptId") Long exceptId,
                                 @Param("now") LocalDateTime now);
}
