package com.myportfy.shared.api;

import static org.junit.jupiter.api.Assertions.*;

import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.shared.api.response.Cursor;
import java.lang.reflect.Method;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;

class CursorTest {
    @Test
    void firstPageUsesSentinelsInsteadOfNull() {
        // Regressão: cursor null em JPQL quebrava no PostgreSQL (500 ao
        // buscar comentários/reações/notificações), embora passasse no H2.
        assertEquals(Instant.EPOCH, Cursor.decodeAsc(null).createdAt());
        assertEquals(0, Cursor.decodeAsc("").id());
        assertTrue(Cursor.decodeDesc(null).createdAt().isAfter(Instant.now()));
        assertEquals(Long.MAX_VALUE, Cursor.decodeDesc(null).id());
    }

    @Test
    void cursorQueriesNeverBindNullParameter() throws Exception {
        for (Class<?> repo :
                new Class<?>[] {PostCommentRepository.class, PostReactionRepository.class, NotificationRepository.class
                }) {
            for (Method m : repo.getDeclaredMethods()) {
                Query q = m.getAnnotation(Query.class);
                if (q == null) continue;
                assertFalse(q.value().contains(":cursorAt is null"), repo.getSimpleName() + "." + m.getName());
                assertFalse(q.value().contains(":cursorScore is null"), repo.getSimpleName() + "." + m.getName());
            }
        }
    }
}
