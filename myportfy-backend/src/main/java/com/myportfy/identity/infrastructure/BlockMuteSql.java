package com.myportfy.identity.infrastructure;

/**
 * Fragmentos SQL dos anti-joins de bloqueio/silêncio, compartilhados
 * pelas projeções de leitura (feed, comentários, busca, notificações,
 * listas). Regra única, sempre na mesma query de projeção com
 * NOT EXISTS sobre as PKs — proibido buscar lista de IDs e montar
 * NOT IN em segunda query.
 *
 * <p>Parâmetro esperado: {@code :me} (id de quem olha, -1 anônimo;
 * anônimo não casa nenhuma linha e vê tudo, como antes).</p>
 */
public final class BlockMuteSql {
    private BlockMuteSql() {
    }

    /**
     * Autor escondido de quem olha: silenciado ativo (expiração
     * resolvida na query) ou bloqueio em qualquer direção.
     *
     * @param authorIdExpr expressão SQL do id do autor (ex.: p.user_id)
     */
    public static String authorVisible(String authorIdExpr) {
        return authorVisible(authorIdExpr, ":me");
    }

    public static String authorVisible(String authorIdExpr, String viewerParam) {
        return "not exists (select 1 from user_mute um"
                + " where um.muter_id = " + viewerParam
                + " and um.muted_id = " + authorIdExpr
                + " and (um.expires_at is null or um.expires_at > now()))"
                + " and " + noBlockEitherWay(authorIdExpr, viewerParam);
    }

    /**
     * Sem bloqueio em qualquer direção entre quem olha e o autor.
     * Silêncio não entra: conteúdo direto de silenciado continua
     * acessível (só some de feed/busca/notificações).
     */
    public static String noBlockEitherWay(String authorIdExpr) {
        return noBlockEitherWay(authorIdExpr, ":me");
    }

    public static String noBlockEitherWay(String authorIdExpr,
                                          String viewerParam) {
        return "not exists (select 1 from user_block ub"
                + " where (ub.blocker_id = " + viewerParam
                + " and ub.blocked_id = " + authorIdExpr + ")"
                + " or (ub.blocker_id = " + authorIdExpr
                + " and ub.blocked_id = " + viewerParam + "))";
    }

    /** Estado "eu silenciei" (só a minha direção) para o menu do autor. */
    public static String mutedByMeExpr(String authorIdExpr) {
        return mutedByMeExpr(authorIdExpr, ":me");
    }

    public static String mutedByMeExpr(String authorIdExpr, String viewerParam) {
        return "case when exists (select 1 from user_mute um"
                + " where um.muter_id = " + viewerParam
                + " and um.muted_id = " + authorIdExpr
                + " and (um.expires_at is null or um.expires_at > now()))"
                + " then true else false end";
    }

    /** Estado "eu bloqueei" (só a minha direção) para o menu do autor. */
    public static String blockedByMeExpr(String authorIdExpr) {
        return blockedByMeExpr(authorIdExpr, ":me");
    }

    public static String blockedByMeExpr(String authorIdExpr,
                                         String viewerParam) {
        return "case when exists (select 1 from user_block ub"
                + " where ub.blocker_id = " + viewerParam
                + " and ub.blocked_id = " + authorIdExpr
                + ") then true else false end";
    }
}
