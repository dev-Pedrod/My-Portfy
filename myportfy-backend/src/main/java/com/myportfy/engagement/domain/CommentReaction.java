package com.myportfy.engagement.domain;

import com.myportfy.account.domain.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(
        name = "comment_reactions",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "uq_comment_reactions_comment_user",
                        columnNames = {"comment_id", "user_id"}))
public class CommentReaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "comment_id", nullable = false)
    private PostComment comment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** O próprio emoji da reação, já canonizado (#855). */
    @Column(nullable = false, length = 32)
    private String type;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public CommentReaction(PostComment c, User u, ReactionEmoji t) {
        comment = c;
        user = u;
        type = t.value();
        createdAt = Instant.now();
    }
}
