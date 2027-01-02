package com.myportfy.notification.application;

import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.engagement.domain.UserMentionedEvent;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.social.domain.UserFollowedEvent;
import com.myportfy.social.infrastructure.BlockMuteRepository;
import java.time.Instant;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.*;

/** Gera notificações a partir dos eventos de domínio, após o commit da ação. */
@Component
public class NotificationListener {
    private final NotificationRepository notifications;
    private final UserRepository users;
    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final DistributedCache cache;
    private final BlockMuteRepository blockMutes;
    private final NotificationEmailProperties emailProperties;

    public NotificationListener(
            NotificationRepository n,
            UserRepository u,
            PostRepository p,
            PostCommentRepository c,
            DistributedCache cache,
            BlockMuteRepository blockMutes,
            NotificationEmailProperties emailProperties) {
        notifications = n;
        users = u;
        posts = p;
        comments = c;
        this.cache = cache;
        this.blockMutes = blockMutes;
        this.emailProperties = emailProperties;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onReacted(PostReactedEvent e) {
        if (e.actorId().equals(e.authorId())) return;
        if (hidden(e.actorId(), List.of(e.authorId())).contains(e.authorId())) return;
        create(
                e.authorId(),
                e.actorId(),
                NotificationType.POST_REACTION,
                e.postId(),
                null,
                "POST_REACTION:" + e.postId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onCommented(PostCommentedEvent e) {
        Set<Long> recipients = new LinkedHashSet<>();
        if (e.parentAuthorId() != null && !e.parentAuthorId().equals(e.actorId())) recipients.add(e.parentAuthorId());
        if (!e.postAuthorId().equals(e.actorId())) recipients.add(e.postAuthorId());
        Set<Long> hidden = hidden(e.actorId(), recipients);
        for (Long recipient : recipients) {
            if (hidden.contains(recipient)) continue;
            NotificationType type = recipient.equals(e.parentAuthorId()) && e.parentAuthorId() != null
                    ? NotificationType.COMMENT_REPLY
                    : NotificationType.POST_COMMENT;
            create(
                    recipient,
                    e.actorId(),
                    type,
                    e.postId(),
                    e.commentId(),
                    type + ":" + e.postId() + ":" + e.commentId());
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onMentioned(UserMentionedEvent e) {
        // Mencao de bloqueado/silenciado nao gera notificacao: lote
        // resolvido em 1 query no banco, sem query por destinatario.
        Set<Long> hidden = hidden(e.actorId(), e.mentionedUserIds());
        for (Long recipient : e.mentionedUserIds()) {
            if (recipient.equals(e.actorId()) || hidden.contains(recipient)) continue;
            // #606: quem foi respondido recebe só COMMENT_REPLY; a
            // MENTION para ele (automática ou digitada no mesmo
            // comentário) é suprimida — um ato, um aviso só.
            if (recipient.equals(e.parentAuthorId())) continue;
            create(
                    recipient,
                    e.actorId(),
                    NotificationType.MENTION,
                    e.postId(),
                    e.commentId(),
                    "MENTION:" + e.postId() + ":" + (e.commentId() == null ? "post" : e.commentId()) + ":" + recipient);
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onFollowed(UserFollowedEvent e) {
        if (e.followerId().equals(e.followingId())) return;
        if (hidden(e.followerId(), List.of(e.followingId())).contains(e.followingId())) return;
        // Refollow dentro de 24h nao renotifica: seguir/deixar de seguir
        // em rajada nao vira spam de notificacao nem de e-mail.
        if (notifications.existsByRecipientIdAndActorIdAndTypeAndCreatedAtAfter(
                e.followingId(),
                e.followerId(),
                NotificationType.FOLLOW,
                Instant.now().minusSeconds(24 * 3600))) return;
        create(e.followingId(), e.followerId(), NotificationType.FOLLOW, null, null, "FOLLOW");
    }

    private Set<Long> hidden(Long actorId, Collection<Long> recipients) {
        return blockMutes.hiddenRecipients(actorId, recipients);
    }

    private void create(
            Long recipientId, Long actorId, NotificationType type, Long postId, Long commentId, String groupKey) {
        // Agrupamento: mesma notificação não lida do grupo soma atores
        // ("fulano e mais 3 reagiram/seguiram"); mesmo ator repetindo não soma.
        if (type == NotificationType.POST_REACTION || type == NotificationType.FOLLOW) {
            // Trava do destinatário antes de consultar-e-criar (#1222):
            // dois eventos simultâneos do mesmo grupo geravam duas
            // notificações não lidas.
            notifications.lockRecipient(recipientId);
            // Follow só agrupa dentro da janela de 24h (#1222): fora
            // dela nasce notificação nova, com a data do evento novo.
            var grouped = type == NotificationType.FOLLOW
                    ? notifications
                            .findFirstByRecipientIdAndGroupKeyAndReadAtIsNullAndCreatedAtAfterOrderByCreatedAtDesc(
                                    recipientId, groupKey, Instant.now().minusSeconds(24 * 3600))
                    : notifications.findFirstByRecipientIdAndGroupKeyAndReadAtIsNullOrderByCreatedAtDesc(
                            recipientId, groupKey);
            if (grouped.isPresent()) {
                Notification existing = grouped.get();
                // O conjunto de atores do grupo decide o incremento
                // (#1222): A, B, A soma 2 atores, não 3.
                int inserted = notifications.registerActor(existing.getId(), actorId, Instant.now());
                if (!existing.getActor().getId().equals(actorId)) {
                    existing.setActor(users.getReferenceById(actorId));
                }
                if (inserted > 0) {
                    existing.setActorCount(existing.getActorCount() + 1);
                }
                notifications.saveAndFlush(existing);
                cache.evict(NotificationService.unreadKey(recipientId));
                return;
            }
        }
        // Menção repetida na edição do mesmo post/comentário não duplica.
        if (type == NotificationType.MENTION && notifications.existsByRecipientIdAndGroupKey(recipientId, groupKey))
            return;
        Notification n = new Notification();
        n.setRecipient(users.getReferenceById(recipientId));
        n.setActor(users.getReferenceById(actorId));
        n.setType(type);
        if (postId != null) n.setPost(posts.getReferenceById(postId));
        if (commentId != null) n.setComment(comments.getReferenceById(commentId));
        n.setGroupKey(groupKey);
        n.setCreatedAt(Instant.now());
        // E-mail só após o atraso configurado (#862:
        // notifications.email.delay, padrão 1h), e apenas se ainda
        // não tiver sido vista no site.
        n.setEmailDueAt(Instant.now().plus(emailProperties.delay()));
        notifications.saveAndFlush(n);
        if (type == NotificationType.POST_REACTION || type == NotificationType.FOLLOW) {
            notifications.registerActor(n.getId(), actorId, Instant.now());
        }
        cache.evict(NotificationService.unreadKey(recipientId));
    }
}
