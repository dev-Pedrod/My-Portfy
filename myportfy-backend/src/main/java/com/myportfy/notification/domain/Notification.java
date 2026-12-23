package com.myportfy.notification.domain;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.engagement.domain.PostComment;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "notifications")
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Identificador público opaco (#570): o id sequencial não sai da API. */
    @Column(name = "public_id", nullable = false, unique = true)
    private java.util.UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = java.util.UUID.randomUUID();
        }
    }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_id", nullable = false)
    private User recipient;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "actor_id", nullable = false)
    private User actor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private NotificationType type;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "post_id")
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "comment_id")
    private PostComment comment;

    @Column(name = "group_key", length = 128)
    private String groupKey;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "actor_count", nullable = false)
    private int actorCount = 1;

    @Column(name = "email_due_at")
    private Instant emailDueAt;

    @Column(name = "email_sent_at")
    private Instant emailSentAt;
}
