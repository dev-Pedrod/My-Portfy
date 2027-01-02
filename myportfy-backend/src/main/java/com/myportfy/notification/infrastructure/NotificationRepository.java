package com.myportfy.notification.infrastructure;

import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    Optional<Notification> findByIdAndRecipientId(Long id, Long recipientId);

    Optional<Notification> findByPublicIdAndRecipientId(java.util.UUID publicId, Long recipientId);

    boolean existsByRecipientIdAndGroupKey(Long recipientId, String groupKey);

    boolean existsByRecipientIdAndActorIdAndTypeAndCreatedAtAfter(
            Long recipientId, Long actorId, NotificationType type, Instant after);

    java.util.Optional<Notification> findFirstByRecipientIdAndGroupKeyAndReadAtIsNullOrderByCreatedAtDesc(
            Long recipientId, String groupKey);

    java.util.Optional<Notification>
            findFirstByRecipientIdAndGroupKeyAndReadAtIsNullAndCreatedAtAfterOrderByCreatedAtDesc(
                    Long recipientId, String groupKey, Instant after);

    /**
     * Trava a linha do destinatário (#1222): serializa o
     * consultar-e-criar do agrupamento por destinatário, sem
     * depender de SQL específico de fornecedor.
     */
    @Query(value = "select id from _user where id = :id for update", nativeQuery = true)
    Long lockRecipient(@Param("id") Long id);

    /**
     * Registra um ator no conjunto do grupo (#1222): retorna 1
     * quando o ator é novo no grupo e 0 quando ele já constava, que
     * é o que decide o incremento do actorCount.
     */
    @org.springframework.transaction.annotation.Transactional
    @Modifying
    @Query(
            value = "insert into notification_actor (notification_id, actor_id, created_at)"
                    + " values (:notificationId, :actorId, :now) on conflict do nothing",
            nativeQuery = true)
    int registerActor(
            @Param("notificationId") Long notificationId, @Param("actorId") Long actorId, @Param("now") Instant now);
    // Digest nao manda ator silenciado/bloqueado: mesmo filtro da lista.
    // Projeção enxuta (#619): joins comuns, sem fetch das entidades.
    @Query("select new com.myportfy.notification.infrastructure.EmailDueNotification("
            + "n.id, r.id, r.username, r.email, r.fullName, a.fullName, n.actorCount, n.type,"
            + " p.publicId, c.publicId, n.groupKey)"
            + " from Notification n join n.recipient r join n.actor a"
            + " left join n.post p left join n.comment c"
            + " where n.readAt is null and n.emailSentAt is null and n.emailDueAt is not null"
            + " and n.emailDueAt<=:now"
            + " and (n.emailClaimedAt is null or n.emailClaimedAt<:claimCutoff)"
            + " and not exists (select 1 from UserMute um where um.muterId=n.recipient.id"
            + " and um.mutedId=n.actor.id and (um.expiresAt is null or um.expiresAt>:now))"
            + " and not exists (select 1 from UserBlock ub"
            + " where (ub.blockerId=n.recipient.id and ub.blockedId=n.actor.id)"
            + " or (ub.blockerId=n.actor.id and ub.blockedId=n.recipient.id))"
            + " order by n.recipient.id,n.createdAt")
    List<EmailDueNotification> findEmailDue(
            @Param("now") Instant now, @Param("claimCutoff") Instant claimCutoff, Pageable pageable);

    /**
     * Claim do digest (#1222): reserva as linhas para esta execução
     * antes do envio. Só pega linhas ainda não enviadas e sem claim
     * vigente (nulo ou vencido); retorna quantas foram reservadas.
     */
    @org.springframework.transaction.annotation.Transactional
    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.emailClaimedAt=:now, n.emailClaimToken=:token"
            + " where n.id in :ids and n.emailSentAt is null"
            + " and (n.emailClaimedAt is null or n.emailClaimedAt<:claimCutoff)")
    int claimEmail(
            @Param("ids") java.util.Collection<Long> ids,
            @Param("now") Instant now,
            @Param("claimCutoff") Instant claimCutoff,
            @Param("token") java.util.UUID token);

    /** Devolve as linhas reservadas por um claim (token da execução que reservou). */
    @Query("select new com.myportfy.notification.infrastructure.EmailDueNotification("
            + "n.id, r.id, r.username, r.email, r.fullName, a.fullName, n.actorCount, n.type,"
            + " p.publicId, c.publicId, n.groupKey)"
            + " from Notification n join n.recipient r join n.actor a"
            + " left join n.post p left join n.comment c"
            + " where n.emailClaimToken=:token and n.emailSentAt is null"
            + " order by n.createdAt")
    List<EmailDueNotification> findEmailClaimed(@Param("token") java.util.UUID token);

    /** Solta o claim sem enviar (falha do provedor): a próxima rodada tenta de novo. */
    @org.springframework.transaction.annotation.Transactional
    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.emailClaimedAt=null, n.emailClaimToken=null"
            + " where n.id in :ids and n.emailSentAt is null")
    int releaseEmailClaim(@Param("ids") java.util.Collection<Long> ids);

    @org.springframework.transaction.annotation.Transactional
    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.emailSentAt=:now, n.emailClaimedAt=null, n.emailClaimToken=null"
            + " where n.id in :ids and n.emailSentAt is null")
    int markEmailSent(@Param("ids") java.util.Collection<Long> ids, @Param("now") Instant now);

    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.readAt=:now where n.recipient.id=:recipientId and n.readAt is null")
    int markAllRead(@Param("recipientId") Long recipientId, @Param("now") Instant now);
}
