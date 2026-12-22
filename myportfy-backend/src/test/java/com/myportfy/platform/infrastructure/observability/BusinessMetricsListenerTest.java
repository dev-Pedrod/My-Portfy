package com.myportfy.platform.infrastructure.observability;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.content.domain.PostCreatedEvent;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.domain.UserRegisteredEvent;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.Test;

class BusinessMetricsListenerTest {

    @Test
    void contaEventosSemLabelDeIdentidade() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        BusinessMetricsListener listener = new BusinessMetricsListener(registry);

        listener.onUserRegistered(new UserRegisteredEvent(new User()));
        listener.onPostCreated(new PostCreatedEvent(10L, 1L));
        listener.onPostCreated(new PostCreatedEvent(11L, 2L));
        listener.onCommentCreated(new PostCommentedEvent(10L, 5L, 1L, 2L, null));
        listener.onReactionCreated(new PostReactedEvent(10L, 1L, 2L, ReactionType.LIKE, Instant.now()));

        assertThat(count(registry, "user_registered")).isEqualTo(1.0);
        assertThat(count(registry, "post_created")).isEqualTo(2.0);
        assertThat(count(registry, "comment_created")).isEqualTo(1.0);
        assertThat(count(registry, "reaction_created")).isEqualTo(1.0);
        // Só a label fechada "event": nenhum id/username/e-mail.
        registry.getMeters().forEach(meter -> assertThat(
                        meter.getId().getTags().stream().map(t -> t.getKey()).toList())
                .containsExactly("event"));
        assertThat(Set.of("user_registered", "post_created", "comment_created", "reaction_created"))
                .containsAll(registry.getMeters().stream()
                        .map(m -> m.getId().getTag("event"))
                        .toList());
    }

    private double count(SimpleMeterRegistry registry, String event) {
        return registry.get("myportfy.business.events")
                .tag("event", event)
                .counter()
                .count();
    }
}
