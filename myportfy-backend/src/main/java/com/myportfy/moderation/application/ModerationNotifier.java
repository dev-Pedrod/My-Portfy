package com.myportfy.moderation.application;

import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.content.application.PostViewTracker;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.moderation.infrastructure.ModerationCaseData;
import com.myportfy.notification.application.NotificationEmailProperties;
import com.myportfy.notification.application.NotificationService;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import java.time.Instant;
import org.springframework.stereotype.Component;

/**
 * Efeitos da decisão de moderação: notifica o autor só da
 * consequência (ocultado/restaurado/removido, com caminho de
 * contestação na tela) e remove o conteúdo quando a ação é remover.
 * O ator da notificação é o próprio autor: denunciante e moderador
 * nunca são expostos.
 */
@Component
public class ModerationNotifier {

    private final NotificationRepository notifications;
    private final UserRepository users;
    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final DistributedCache cache;
    private final PostViewTracker views;
    private final NotificationEmailProperties emailProperties;

    public ModerationNotifier(
            NotificationRepository notifications,
            UserRepository users,
            PostRepository posts,
            PostCommentRepository comments,
            DistributedCache cache,
            PostViewTracker views,
            NotificationEmailProperties emailProperties) {
        this.notifications = notifications;
        this.users = users;
        this.posts = posts;
        this.comments = comments;
        this.cache = cache;
        this.views = views;
        this.emailProperties = emailProperties;
    }

    public void notifyAuthor(ModerationCaseData moderationCase, boolean hidden) {
        Notification notification = new Notification();
        notification.setRecipient(users.getReferenceById(moderationCase.targetAuthorId()));
        notification.setActor(users.getReferenceById(moderationCase.targetAuthorId()));
        notification.setType(NotificationType.MODERATION);
        if ("POST".equals(moderationCase.targetType()) && posts.existsById(moderationCase.targetId())) {
            notification.setPost(posts.getReferenceById(moderationCase.targetId()));
        }
        if ("COMMENT".equals(moderationCase.targetType()) && comments.existsById(moderationCase.targetId())) {
            notification.setComment(comments.getReferenceById(moderationCase.targetId()));
            comments.findById(moderationCase.targetId()).ifPresent(comment -> notification.setPost(comment.getPost()));
        }
        notification.setGroupKey("MODERATION:" + moderationCase.id() + ":" + (hidden ? "HIDDEN" : "RESTORED"));
        notification.setCreatedAt(Instant.now());
        // Mesmo atraso configurado do restante do digest (#862):
        // notifications.email.delay, padrão 1h (#903).
        notification.setEmailDueAt(Instant.now().plus(emailProperties.delay()));
        notifications.saveAndFlush(notification);
        cache.evict(NotificationService.unreadKey(moderationCase.targetAuthorId()));
    }

    /** Remover: post sai de vez; comentário vira soft-delete. */
    public void removeTarget(ModerationCaseData moderationCase) {
        if ("POST".equals(moderationCase.targetType())) {
            posts.deleteById(moderationCase.targetId());
            posts.flush();
            return;
        }
        comments.findById(moderationCase.targetId()).ifPresent(comment -> {
            if (comment.getDeletedAt() == null) {
                Long authorId = comment.getAuthor().getId();
                Long postId = comment.getPost().getId();
                comment.setDeletedAt(Instant.now());
                comment.setContent("");
                comment.setImageUrl(null);
                comments.saveAndFlush(comment);
                // Autor desativado: a contribuição dele já saiu dos
                // contadores na desativação (#833) — repetir o delta
                // e a ressincronização subtrairia em dobro.
                if (!users.existsDisabledById(authorId)) {
                    posts.addCommentCount(postId, -1);
                    // Como na exclusão normal (#842): ressincroniza a
                    // escada do autor — sem isto, o +4 de "comentou"
                    // e a flag commented ficavam para sempre no score.
                    views.commentChanged(authorId, postId);
                }
            }
        });
    }
}
