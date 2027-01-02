package com.myportfy.notification.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import lombok.*;

/**
 * Ator de um grupo de notificações (#1222): o conjunto persistido de
 * quem já somou no actorCount de uma notificação agrupada. Existe
 * como entidade para o schema nascer dela nos testes, como o
 * FollowStamp; a escrita é pelo insert com conflito ignorado do
 * NotificationRepository, que é quem decide o incremento.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "notification_actor")
public class NotificationActor {

    @EmbeddedId
    private Id id;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public NotificationActor(Long notificationId, Long actorId) {
        this.id = new Id(notificationId, actorId);
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    @Embeddable
    public static class Id implements Serializable {
        @Column(name = "notification_id", nullable = false)
        private Long notificationId;

        @Column(name = "actor_id", nullable = false)
        private Long actorId;
    }
}
