package com.myportfy.engagement.domain;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(
        name = "post_reactions",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "uq_post_reactions_post_user",
                        columnNames = {"post_id", "user_id"}))
public class PostReaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** O próprio emoji da reação, já canonizado (#855). */
    @Column(nullable = false, length = 32)
    private String type;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public PostReaction(Post post, User user, ReactionEmoji type) {
        this.post = post;
        this.user = user;
        this.type = type.value();
        this.createdAt = Instant.now();
    }
}
