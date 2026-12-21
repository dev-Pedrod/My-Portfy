package com.myportfy.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.time.Instant;

/**
 * Atividade pública do perfil (reagiu/comentou/seguiu) por IDs, sem
 * associação JPA: escrita e leitura são SQL nativo por ID
 * (UserActivityRepository/UserProfileRepository). A entidade existe
 * para o schema de teste (create-drop) e a validação do Hibernate
 * contra a V32.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "user_activity")
@Check(constraints = "type in ('REACTION', 'COMMENT', 'FOLLOW')")
public class UserActivity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "actor_id", nullable = false)
    private Long actorId;

    @Column(nullable = false, length = 16)
    private String type;

    @Column(name = "target_post_id")
    private Long targetPostId;

    @Column(name = "target_user_id")
    private Long targetUserId;

    @Column(name = "target_comment_id")
    private Long targetCommentId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
