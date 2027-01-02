package com.myportfy.engagement.api.response;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;

/**
 * Um grupo do resumo de reações (#855): o emoji canonizado e quantas
 * pessoas reagiram com ele. O resumo é agregação de leitura resolvida
 * na projeção (uma query só), ordenado por contagem desc — o desempate
 * é o próprio emoji, para a ordem ser estável entre leituras.
 */
public record ReactionSummary(String emoji, int count) {

    /** Ordem do resumo em toda superfície: contagem desc, emoji como desempate estável. */
    public static List<ReactionSummary> sorted(Collection<ReactionSummary> groups) {
        return groups.stream()
                .sorted(Comparator.comparingInt(ReactionSummary::count)
                        .reversed()
                        .thenComparing(ReactionSummary::emoji))
                .toList();
    }
}
