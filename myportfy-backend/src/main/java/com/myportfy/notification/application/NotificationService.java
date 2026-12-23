package com.myportfy.notification.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.notification.api.response.NotificationResponse;
import com.myportfy.notification.api.response.UnreadCount;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationQueryRepository;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.api.response.Cursor;
import com.myportfy.shared.domain.InteractionException;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {
    private final NotificationRepository notifications;
    private final NotificationQueryRepository queries;
    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;

    public NotificationService(
            NotificationRepository n, NotificationQueryRepository q, CurrentUserProvider c, DistributedCache cache) {
        notifications = n;
        queries = q;
        currentUser = c;
        this.cache = cache;
    }

    private Long me() {
        Long id = currentUser.id();
        if (id == null)
            throw new InteractionException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado.");
        return id;
    }

    public static String unreadKey(long userId) {
        return "notification:unread:" + userId;
    }
    /** Lista em 1 query de projecao (ator e post em join). */
    @Transactional(readOnly = true)
    public CursorPage<NotificationResponse> list(String cursorRaw, Integer limit) {
        Cursor cursor = Cursor.decodeDesc(cursorRaw);
        int size = Cursor.clampLimit(limit);
        var rows = queries.page(me(), cursor.createdAt(), cursor.id(), size + 1);
        boolean more = rows.size() > size;
        if (more) rows = new ArrayList<>(rows.subList(0, size));
        String next = more && !rows.isEmpty()
                ? Cursor.encode(
                        rows.get(rows.size() - 1).createdAt(),
                        rows.get(rows.size() - 1).id())
                : null;
        return new CursorPage<>(
                rows.stream()
                        .map(n -> new NotificationResponse(
                                n.publicId(),
                                NotificationType.valueOf(n.type()),
                                n.actor(),
                                n.actorCount(),
                                n.postPublicId(),
                                n.postTitle(),
                                n.commentPublicId(),
                                n.read(),
                                n.createdAt()))
                        .toList(),
                next);
    }
    /**
     * Polling do sino: cache curto por usuario (45s), invalidado na
     * escrita (nova notificacao, marcar lida). Sem Redis, cai para a
     * query indexada, como antes: 1 query no pior caso, 0 no quente.
     * So o numero vai ao cache, nenhum dado da notificacao.
     */
    @Transactional(readOnly = true)
    public UnreadCount unreadCount() {
        long me = me();
        Long unread = cache.getOrLoad(
                unreadKey(me), Duration.ofSeconds(45), Long.class, () -> queries.countUnreadVisible(me));
        return new UnreadCount(unread == null ? 0 : unread);
    }

    @Transactional
    public void markRead(String rawId) {
        long id = resolveNotificationId(rawId);
        // Escondida por silencio/bloqueio responde como inexistente.
        if (!queries.isVisible(me(), id))
            throw InteractionException.notFound("NOTIFICATION_NOT_FOUND", "Notificação não encontrada.");
        Notification n = notifications
                .findByIdAndRecipientId(id, me())
                .orElseThrow(
                        () -> InteractionException.notFound("NOTIFICATION_NOT_FOUND", "Notificação não encontrada."));
        if (n.getReadAt() == null) {
            n.setReadAt(Instant.now());
            notifications.saveAndFlush(n);
            cache.evict(unreadKey(me()));
        }
    }

    /**
     * Resolve o identificador da rota de leitura: o formato público é o
     * publicId (#570); o numérico segue como compatibilidade interna.
     */
    @Transactional(readOnly = true)
    public long resolveNotificationId(String raw) {
        try {
            return notifications
                    .findByPublicIdAndRecipientId(java.util.UUID.fromString(raw), me())
                    .map(Notification::getId)
                    .orElseThrow(() ->
                            InteractionException.notFound("NOTIFICATION_NOT_FOUND", "Notificação não encontrada."));
        } catch (IllegalArgumentException notUuid) {
            try {
                return Long.parseLong(raw);
            } catch (NumberFormatException notNumber) {
                throw InteractionException.notFound("NOTIFICATION_NOT_FOUND", "Notificação não encontrada.");
            }
        }
    }

    @Transactional
    public void markAllRead() {
        queries.markAllVisibleRead(me(), Instant.now());
        cache.evict(unreadKey(me()));
    }
}
