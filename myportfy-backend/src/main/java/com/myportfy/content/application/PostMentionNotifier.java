package com.myportfy.content.application;

import com.myportfy.account.application.MentionResolver;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.RichTextSanitizer;
import com.myportfy.engagement.domain.UserMentionedEvent;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Publica o evento de menções de um post salvo: resolve os @ no
 * texto puro do conteúdo e, havendo mencionados, emite o
 * {@link UserMentionedEvent} para a notificação.
 */
@Component
class PostMentionNotifier {

    private final MentionResolver mentions;
    private final ApplicationEventPublisher events;

    PostMentionNotifier(MentionResolver mentions, ApplicationEventPublisher events) {
        this.mentions = mentions;
        this.events = events;
    }

    void notifyMentions(Post post, Long actorId) {
        List<Long> mentioned = mentions.mentionedIds(RichTextSanitizer.plainText(post.getContent()), actorId);
        if (!mentioned.isEmpty()) {
            events.publishEvent(new UserMentionedEvent(post.getId(), null, actorId, mentioned, null));
        }
    }
}
