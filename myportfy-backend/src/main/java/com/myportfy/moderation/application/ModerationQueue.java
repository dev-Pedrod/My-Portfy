package com.myportfy.moderation.application;

import com.myportfy.account.domain.Role;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.moderation.api.response.ModerationCasePage;
import com.myportfy.moderation.api.response.ModerationCaseResponse;
import com.myportfy.moderation.api.response.ModerationLogResponse;
import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.shared.domain.InteractionException;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Fila de casos e log, somente para administradores. */
@Service
public class ModerationQueue {

    private final CurrentUserProvider currentUser;
    private final ModerationCaseQueries caseQueries;

    public ModerationQueue(CurrentUserProvider currentUser, ModerationCaseQueries caseQueries) {
        this.currentUser = currentUser;
        this.caseQueries = caseQueries;
    }

    private long requireAdmin() {
        Long id = currentUser.id();
        if (id == null) {
            throw new InteractionException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado.");
        }
        if (!currentUser.hasRole(Role.ADMIN)) {
            throw InteractionException.forbidden(
                    "MODERATION_FORBIDDEN", "A fila de moderação é só para administradores.");
        }
        return id;
    }

    public ModerationCasePage queue(String cursorRaw, Integer sizeRaw) {
        return queue(cursorRaw, sizeRaw, false);
    }

    /**
     * Fila de revisão ou, com {@code resolvedHidden}, casos já
     * resolvidos cujo alvo continua oculto (restauráveis).
     */
    @Transactional(readOnly = true)
    public ModerationCasePage queue(String cursorRaw, Integer sizeRaw, boolean resolvedHidden) {
        requireAdmin();
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        ModerationQueueCursor.QueueCursor cursor = ModerationQueueCursor.QueueCursor.decode(cursorRaw);
        Instant now = Instant.now();
        List<ModerationCaseResponse> rows = caseQueries.queue(
                cursor == null ? Double.MAX_VALUE : cursor.score(),
                cursor == null ? Instant.EPOCH : cursor.first(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1,
                now,
                resolvedHidden);
        boolean hasNext = rows.size() > size;
        List<ModerationCaseResponse> items = hasNext ? rows.subList(0, size) : rows;
        String nextCursor = hasNext && !items.isEmpty()
                ? ModerationQueueCursor.QueueCursor.encode(items.get(items.size() - 1))
                : null;
        return new ModerationCasePage(items, nextCursor);
    }

    @Transactional(readOnly = true)
    public List<ModerationLogResponse> caseLog(String caseRef) {
        requireAdmin();
        return caseQueries.caseLog(ModerationCaseRef.resolve(caseQueries, caseRef));
    }
}
