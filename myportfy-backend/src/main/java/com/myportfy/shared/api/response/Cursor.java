package com.myportfy.shared.api.response;

import com.myportfy.shared.domain.InteractionException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

/** Cursor opaco (createdAt,id) para paginação sem offset. */
public record Cursor(Instant createdAt, long id) {
    /**
     * O instante vai com precisão total (segundo + nanos): truncar
     * para milissegundos repetia o último item da página na seguinte
     * quando duas linhas caíam no mesmo milissegundo (o banco guarda
     * microssegundos). O decode aceita o formato legado de 2 partes
     * para cursores emitidos antes desta correção.
     */
    public static String encode(Instant t, long id) {
        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString((t.getEpochSecond() + ":" + t.getNano() + ":" + id).getBytes(StandardCharsets.UTF_8));
    }

    public static Cursor decode(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            String[] p = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8).split(":");
            if (p.length == 2) return new Cursor(Instant.ofEpochMilli(Long.parseLong(p[0])), Long.parseLong(p[1]));
            return new Cursor(Instant.ofEpochSecond(Long.parseLong(p[0]), Long.parseLong(p[1])), Long.parseLong(p[2]));
        } catch (Exception e) {
            throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
        }
    }
    /**
     * Primeira página sem cursor: sentinelas em vez de null. Parâmetro
     * null em query JPQL ("(:cursorAt is null or ...)") quebra no
     * PostgreSQL (tipo do parâmetro indeterminado -> 500), embora passe
     * no H2 dos testes. Sentinela mantém o tipo e o índice utilizável.
     */
    public static Cursor firstAsc() {
        return new Cursor(Instant.EPOCH, 0);
    }

    public static Cursor firstDesc() {
        return new Cursor(Instant.parse("9999-12-31T23:59:59Z"), Long.MAX_VALUE);
    }

    public static Cursor decodeAsc(String raw) {
        Cursor c = decode(raw);
        return c == null ? firstAsc() : c;
    }

    public static Cursor decodeDesc(String raw) {
        Cursor c = decode(raw);
        return c == null ? firstDesc() : c;
    }

    public static int clampLimit(Integer limit) {
        return limit == null ? 20 : Math.max(1, Math.min(limit, 50));
    }
}
