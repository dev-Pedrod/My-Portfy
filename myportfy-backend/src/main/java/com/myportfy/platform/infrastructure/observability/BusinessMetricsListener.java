package com.myportfy.platform.infrastructure.observability;

import com.myportfy.content.domain.PostCreatedEvent;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.identity.domain.UserRegisteredEvent;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Negócio mínimo em métrica, sem dado pessoal: cadastros, posts,
 * comentários e reações criados. Só o nome do evento vira label
 * (conjunto fechado, cardinalidade mínima); ids dos eventos nunca
 * viram label. Conta após o commit para não registrar fato que a
 * transação desfez; fora de transação, conta na hora.
 */
@Component
public class BusinessMetricsListener {

    private final Counter userRegistered;
    private final Counter postCreated;
    private final Counter commentCreated;
    private final Counter reactionCreated;

    public BusinessMetricsListener(MeterRegistry registry) {
        this.userRegistered = counter(registry, "user_registered");
        this.postCreated = counter(registry, "post_created");
        this.commentCreated = counter(registry, "comment_created");
        this.reactionCreated = counter(registry, "reaction_created");
    }

    private static Counter counter(MeterRegistry registry, String event) {
        return Counter.builder("myportfy.business.events")
                .description("Eventos de negócio criados")
                .tag("event", event)
                .register(registry);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onUserRegistered(UserRegisteredEvent event) {
        userRegistered.increment();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onPostCreated(PostCreatedEvent event) {
        postCreated.increment();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onCommentCreated(PostCommentedEvent event) {
        commentCreated.increment();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onReactionCreated(PostReactedEvent event) {
        reactionCreated.increment();
    }
}
