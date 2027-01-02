package com.myportfy.shared.text;

import java.util.Locale;

/**
 * Dobra de acentos do casamento de texto das buscas (busca global
 * #1195, feed e sugestões de menção #1200): o termo e as colunas
 * consultadas passam pela mesma tradução de caractere acentuado
 * para a letra base, então "atualizacao" encontra "Atualização" e
 * "coração" encontra "coracao", nos dois sentidos.
 *
 * <p>A tradução é a função {@code translate} do banco (Postgres em
 * produção, H2 nos testes), aplicada na própria consulta: nenhuma
 * coluna nova, nenhuma migration de dados. O termo é dobrado aqui,
 * em Java, e a coluna é dobrada na expressão da consulta, sempre
 * com os mesmos literais {@link #ACCENTED_CHARS}/{@link #BASE_CHARS}:
 * os índices trigram de expressão da V70 repetem esses literais;
 * mudou um lado, muda o outro.
 *
 * <p>Vive no kernel compartilhado porque mais de um contexto casa
 * texto com ela; os literais são uma fonte só.
 */
public final class AccentFold {

    /** Caracteres acentuados, minúsculos: a coluna passa por {@code lower} antes da tradução. */
    public static final String ACCENTED_CHARS = "áàâãäéèêëíìîïóòôõöúùûüçñýÿ";

    /** Letra base de cada caractere de {@link #ACCENTED_CHARS}, na mesma posição. */
    public static final String BASE_CHARS = "aaaaaeeeeiiiiooooouuuucnyy";

    private AccentFold() {}

    /** Termo da busca em minúsculas e sem acento, pronto para os parâmetros de LIKE/igualdade. */
    public static String foldTerm(String term) {
        String lowered = term.toLowerCase(Locale.ROOT);
        StringBuilder folded = new StringBuilder(lowered.length());
        for (int i = 0; i < lowered.length(); i++) {
            char current = lowered.charAt(i);
            int index = ACCENTED_CHARS.indexOf(current);
            folded.append(index >= 0 ? BASE_CHARS.charAt(index) : current);
        }
        return folded.toString();
    }

    /**
     * Expressão JPQL da coluna dobrada; casa com o termo de {@link #foldTerm(String)}. É a
     * função {@code accent_fold} registrada por {@link AccentFoldFunctionContributor}: o texto
     * curto preserva o orçamento de memória do cache de planos (#1106).
     */
    public static String jpql(String column) {
        return "accent_fold(" + column + ")";
    }

    /** Expressão em SQL nativo da coluna dobrada; casa com o termo de {@link #foldTerm(String)}. */
    public static String sql(String column) {
        return "translate(lower(" + column + "), '" + ACCENTED_CHARS + "', '" + BASE_CHARS + "')";
    }
}
