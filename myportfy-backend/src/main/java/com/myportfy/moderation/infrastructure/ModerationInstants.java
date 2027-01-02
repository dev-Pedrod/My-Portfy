package com.myportfy.moderation.infrastructure;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;

/** Normalização de timestamp nativo (H2 x Postgres) da moderação. */
final class ModerationInstants {

    private ModerationInstants() {}

    static Instant toInstant(Object value) {
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof OffsetDateTime offset) {
            return offset.toInstant();
        }
        if (value instanceof java.sql.Timestamp timestamp) {
            return timestamp.toInstant();
        }
        if (value instanceof LocalDateTime local) {
            return local.toInstant(java.time.ZoneOffset.UTC);
        }
        throw new IllegalStateException("Tipo de timestamp inesperado: " + value.getClass());
    }
}
