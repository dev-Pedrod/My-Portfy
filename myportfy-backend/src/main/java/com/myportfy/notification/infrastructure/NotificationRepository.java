package com.myportfy.notification.infrastructure;

import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    @Query(
            "select n from Notification n join fetch n.actor join fetch n.post where n.recipient.id=:recipientId and (n.createdAt<:cursorAt or (n.createdAt=:cursorAt and n.id<:cursorId)) order by n.createdAt desc,n.id desc")
    List<Notification> findPage(
            @Param("recipientId") Long recipientId,
            @Param("cursorAt") Instant cursorAt,
            @Param("cursorId") Long cursorId,
            Pageable pageable);

    long countByRecipientIdAndReadAtIsNull(Long recipientId);

    Optional<Notification> findByIdAndRecipientId(Long id, Long recipientId);

    Optional<Notification> findByPublicIdAndRecipientId(java.util.UUID publicId, Long recipientId);

    boolean existsByRecipientIdAndActorIdAndGroupKeyAndReadAtIsNull(Long recipientId, Long actorId, String groupKey);

    boolean existsByRecipientIdAndGroupKey(Long recipientId, String groupKey);

    boolean existsByRecipientIdAndActorIdAndTypeAndCreatedAtAfter(
            Long recipientId, Long actorId, NotificationType type, Instant after);

    java.util.Optional<Notification> findFirstByRecipientIdAndGroupKeyAndReadAtIsNullOrderByCreatedAtDesc(
            Long recipientId, String groupKey);
    // Digest nao manda ator silenciado/bloqueado: mesmo filtro da lista.
    // Projeção enxuta (#619): joins comuns, sem fetch das entidades.
    @Query("select new com.myportfy.notification.infrastructure.EmailDueNotification("
            + "n.id, r.id, r.username, r.email, r.fullName, a.fullName, n.actorCount, n.type,"
            + " p.publicId, c.publicId)"
            + " from Notification n join n.recipient r join n.actor a"
            + " left join n.post p left join n.comment c"
            + " where n.readAt is null and n.emailSentAt is null and n.emailDueAt is not null"
            + " and n.emailDueAt<=:now"
            + " and not exists (select 1 from UserMute um where um.muterId=n.recipient.id"
            + " and um.mutedId=n.actor.id and (um.expiresAt is null or um.expiresAt>:now))"
            + " and not exists (select 1 from UserBlock ub"
            + " where (ub.blockerId=n.recipient.id and ub.blockedId=n.actor.id)"
            + " or (ub.blockerId=n.actor.id and ub.blockedId=n.recipient.id))"
            + " order by n.recipient.id,n.createdAt")
    List<EmailDueNotification> findEmailDue(@Param("now") Instant now, Pageable pageable);

    @org.springframework.transaction.annotation.Transactional
    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.emailSentAt=:now where n.id in :ids and n.emailSentAt is null")
    int markEmailSent(@Param("ids") java.util.Collection<Long> ids, @Param("now") Instant now);

    @Modifying(clearAutomatically = true)
    @Query("update Notification n set n.readAt=:now where n.recipient.id=:recipientId and n.readAt is null")
    int markAllRead(@Param("recipientId") Long recipientId, @Param("now") Instant now);
}
