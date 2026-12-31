package com.myportfy.search.infrastructure;

import com.myportfy.content.api.projection.FeedPostProjection;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.search.api.request.SearchFilters;
import com.myportfy.search.api.response.PortfolioResult;
import com.myportfy.search.api.response.SearchPage;
import com.myportfy.search.api.response.UserResult;
import com.myportfy.shared.text.AccentFold;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consultas da busca global. Ranking simples e previsível:
 * correspondência exata, depois prefixo, depois parcial;
 * postagens desempatam por recência. Somente colunas públicas
 * são projetadas (nunca e-mail/senha). LIKE escapado. O
 * casamento é sem acento nos dois sentidos ({@link AccentFold}):
 * termo e coluna passam pela mesma dobra de caracteres.
 *
 * <p>Transação readOnly por método (#1002): a conexão do pool só
 * fica presa durante as consultas da própria seção, nunca durante
 * a busca inteira — antes o {@code @Transactional} morava no
 * serviço e uma chamada {@code type=all} segurava a mesma conexão
 * pelas três seções. Toda consulta nasce com o teto de
 * {@link #QUERY_TIMEOUT_MS}.
 */
@Repository
@Transactional(readOnly = true)
public class SearchRepository {

    /**
     * Teto de cada consulta da busca, em ms (#1002): consulta
     * travada estoura em ~8s e vira o erro por seção que o front
     * já trata (#837), em vez de segurar a conexão do pool até o
     * statement_timeout de 30s do servidor (V28) — no incidente de
     * 2026-12-28 a busca reteve conexões por 30s+, o health check
     * entrou em timeout e a instância reiniciou.
     */
    static final int QUERY_TIMEOUT_MS = 8000;
    /** UUID nativo: o H2 devolve byte[16] e o Postgres, UUID/String. */
    private static java.util.UUID toUuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.util.UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes) {
            long most = 0;
            long least = 0;
            for (int i = 0; i < 8; i++) {
                most = (most << 8) | (bytes[i] & 0xffL);
            }
            for (int i = 8; i < 16; i++) {
                least = (least << 8) | (bytes[i] & 0xffL);
            }
            return new java.util.UUID(most, least);
        }
        return java.util.UUID.fromString(value.toString());
    }

    @PersistenceContext
    private EntityManager em;

    /** Projeção de posts do feed, pela API pública do content (#1141). */
    private final FeedPostProjection feedPostProjection;

    public SearchRepository(FeedPostProjection feedPostProjection) {
        this.feedPostProjection = feedPostProjection;
    }

    private static String escapeLike(String term) {
        return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private Map<String, Object> params(String query) {
        String folded = AccentFold.foldTerm(query);
        Map<String, Object> p = new HashMap<>();
        p.put("exact", folded);
        p.put("prefix", escapeLike(folded) + "%");
        p.put("contains", "%" + escapeLike(folded) + "%");
        return p;
    }

    /** Busca size+1: a linha extra so diz se ha proxima pagina, sem COUNT. */
    private Query bind(Query q, Map<String, Object> params, int page, int size) {
        bindPresent(q, params);
        // Toda consulta paginada da busca nasce com o teto de tempo (#1002).
        q.setHint("jakarta.persistence.query.timeout", QUERY_TIMEOUT_MS);
        return q.setFirstResult(page * size).setMaxResults(size + 1);
    }

    /** Liga só os parâmetros que a consulta realmente declara. */
    private void bindPresent(Query q, Map<String, Object> params) {
        q.getParameters().forEach(parameter -> {
            if (parameter.getName() != null && params.containsKey(parameter.getName())) {
                q.setParameter(parameter.getName(), params.get(parameter.getName()));
            }
        });
    }

    private static <T> SearchPage<T> page(List<T> content, int page, int size) {
        boolean hasNext = content.size() > size;
        return new SearchPage<>(hasNext ? content.subList(0, size) : content, page, hasNext);
    }

    /**
     * Usuários em SQL nativo para o LEFT JOIN de user_follow trazer
     * followedByMe na mesma query (botão Seguir na busca, sem N+1).
     * Só colunas públicas; usuário desativado não aparece.
     *
     * <p>Filtros da #1144 sobre os joins que a query já faz, sem
     * statement novo: "somente com portfólio" é o template ativo
     * existir (o LEFT JOIN já ignora o desativado na cláusula ON) e
     * "somente quem não sigo" é o join de follow não casar. A
     * ordenação por data troca o ORDER BY inteiro; o conjunto de
     * textos possíveis é fechado (3 ordenações × fragmentos fixos),
     * então o cache de planos da #1106 continua com poucas JPQL/SQL
     * para aquecer.
     */
    public SearchPage<UserResult> searchUsers(String query, int page, int size, long viewerId, SearchFilters filters) {
        Map<String, Object> p = params(query);
        p.put("viewer", viewerId);
        String filterSql = "";
        if (filters.onlyWithPortfolio()) {
            filterSql += " and t.id is not null";
        }
        if (filters.onlyNotFollowing()) {
            filterSql += " and mf.follower_id is null";
        }
        String orderSql =
                switch (filters.sort()) {
                    case NEWEST -> " order by u.created_at desc, u.username";
                    case OLDEST -> " order by u.created_at asc, u.username";
                    case RELEVANCE -> " order by case when " + AccentFold.sql("u.username") + " = :exact then 0"
                            + " when " + AccentFold.sql("u.username") + " like :prefix escape '\\' then 1"
                            + " when " + AccentFold.sql("u.full_name") + " like :prefix escape '\\' then 2"
                            + " else 3 end, u.username";
                };
        @SuppressWarnings("unchecked")
        List<Tuple> rows = bind(
                        em.createNativeQuery(
                                "select u.public_id as user_public_id, u.username as user_username,"
                                        + " u.full_name as user_full_name,"
                                        + " u.profile_pictureurl as user_profile_pictureurl,"
                                        + " u.gender as user_gender, u.avatar_choice as user_avatar_choice,"
                                        + " t.headline as template_headline,"
                                        + " case when mf.follower_id is null then false else true end"
                                        + " as followed_by_me,"
                                        + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + " as muted_by_me,"
                                        + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer") + " as blocked_by_me"
                                        + " from _user u"
                                        + " left join _template t on t.owner_id = u.id"
                                        + " and t.disabled_at is null"
                                        + " left join user_follow mf on mf.follower_id = :viewer"
                                        + " and mf.following_id = u.id"
                                        + " where u.disabled_at is null"
                                        // Silenciado/bloqueado some da busca de quem olha.
                                        + " and " + BlockMuteSql.authorVisible("u.id", ":viewer")
                                        + " and (" + AccentFold.sql("u.username") + " like :contains escape '\\'"
                                        + " or " + AccentFold.sql("u.full_name") + " like :contains escape '\\')"
                                        + filterSql
                                        + orderSql,
                                Tuple.class),
                        p,
                        page,
                        size)
                .getResultList();
        List<UserResult> content = rows.stream()
                .map(r -> new UserResult(
                        toUuid(r.get("user_public_id")),
                        (String) r.get("user_username"),
                        (String) r.get("user_full_name"),
                        (String) r.get("user_profile_pictureurl"),
                        (String) r.get("user_gender"),
                        (String) r.get("user_avatar_choice"),
                        (String) r.get("template_headline"),
                        Boolean.TRUE.equals(r.get("followed_by_me")),
                        Boolean.TRUE.equals(r.get("muted_by_me")),
                        Boolean.TRUE.equals(r.get("blocked_by_me"))))
                .toList();
        return page(content, page, size);
    }

    /** Anti-join JPQL de silencio/bloqueio (mesma regra do SQL nativo). */
    private static String visibleJpql(String authorId) {
        return " and not exists (select 1 from UserMute um"
                + " where um.muterId = :viewer and um.mutedId = " + authorId
                + " and (um.expiresAt is null or um.expiresAt > :now))"
                + " and not exists (select 1 from UserBlock ub"
                + " where (ub.blockerId = :viewer and ub.blockedId = "
                + authorId + ") or (ub.blockerId = " + authorId
                + " and ub.blockedId = :viewer))";
    }

    /**
     * Postagens em duas etapas, como manda a regra de paginação:
     * a JPQL da busca escolhe só os ids da página (casamento,
     * visibilidade e ranking são dela) e a renderização de cada
     * post é a projeção ÚNICA do feed (#1141), pedida pela API
     * pública do content ({@link FeedPostProjection}) — a tela da
     * busca monta o mesmo componente do feed, então a resposta é
     * o mesmo {@code PostResponse}, sem projeção paralela para
     * divergir. Statements por busca de postagens: ids (1) +
     * projeção (1) + galerias em lote (1).
     */
    public SearchPage<PostResponse> searchPosts(
            String query, int page, int size, long viewerId, SearchFilters filters) {
        Map<String, Object> p = params(query);
        p.put("viewer", viewerId);
        p.put("now", java.time.Instant.now());
        String where = " from _post post join post.author author"
                + " where (" + AccentFold.jpql("post.title") + " like :contains escape '\\'"
                + " or " + AccentFold.jpql("post.content") + " like :contains escape '\\'"
                + " or exists (select c from post.categories c where "
                + AccentFold.jpql("c.name") + " like :contains escape '\\'))"
                + " and post.hiddenAt is null"
                + visibleJpql("author.id");
        // Filtros da #1144 dentro da JPQL dos ids: valem para o
        // resultado inteiro, não só para a página carregada, e a
        // projeção do feed segue recebendo só os ids já filtrados.
        // Categoria é a associação que a postagem já tem; "com
        // foto" é a capa desnormalizada (ImageURL), a mesma que a
        // projeção exibe — post com galeria sempre tem capa.
        if (filters.categoryId() != null) {
            where += " and exists (select c from post.categories c where c.id = :categoryId)";
            p.put("categoryId", filters.categoryId());
        }
        if (filters.hasPhoto()) {
            where += " and post.ImageURL is not null";
        }
        String orderBy =
                switch (filters.sort()) {
                    case NEWEST -> " order by post.createdAt desc, post.id desc";
                    case OLDEST -> " order by post.createdAt asc, post.id asc";
                    case RELEVANCE -> " order by case when " + AccentFold.jpql("post.title") + " = :exact then 0"
                            + " when " + AccentFold.jpql("post.title") + " like :prefix escape '\\' then 1 else 2 end,"
                            + " post.createdAt desc";
                };
        @SuppressWarnings("unchecked")
        List<Tuple> rows = bind(
                        em.createQuery("select post.id as post_id" + where + orderBy, Tuple.class), p, page, size)
                .getResultList();

        boolean hasNext = rows.size() > size;
        List<Long> pageIds =
                rows.stream().limit(size).map(r -> (Long) r.get("post_id")).toList();
        List<PostResponse> content = feedPostProjection.projectByIds(pageIds, viewerId);
        return new SearchPage<>(content, page, hasNext);
    }

    public SearchPage<PortfolioResult> searchPortfolios(
            String query, int page, int size, long viewerId, SearchFilters filters) {
        Map<String, Object> p = params(query);
        p.put("viewer", viewerId);
        p.put("now", java.time.Instant.now());
        // Sem filtro de categoria (#1144): o portfólio atual não
        // guarda categoria — a vitrine da home é cor e fontes no
        // front, sem persistência. Só a ordenação por data entra.
        String orderBy =
                switch (filters.sort()) {
                    case NEWEST -> " order by t.createdAt desc, owner.username";
                    case OLDEST -> " order by t.createdAt asc, owner.username";
                    case RELEVANCE -> " order by case when " + AccentFold.jpql("owner.username") + " = :exact then 0"
                            + " when " + AccentFold.jpql("owner.username") + " like :prefix escape '\\' then 1"
                            + " when " + AccentFold.jpql("t.displayName")
                            + " like :prefix escape '\\' then 2 else 3 end,"
                            + " owner.username";
                };
        String where = " from _template t join t.owner owner"
                + " where (" + AccentFold.jpql("owner.username") + " like :contains escape '\\'"
                + " or " + AccentFold.jpql("t.displayName") + " like :contains escape '\\'"
                + " or " + AccentFold.jpql("t.headline") + " like :contains escape '\\'"
                + " or " + AccentFold.jpql("t.bio") + " like :contains escape '\\'"
                + " or exists (select s from _portfolio_section s where s.template = t"
                + "   and (s.visible is null or s.visible = true)"
                + "   and (" + AccentFold.jpql("s.title") + " like :contains escape '\\'"
                + "        or " + AccentFold.jpql("s.text") + " like :contains escape '\\'"
                + "        or exists (select i from s.items i"
                + "                   where " + AccentFold.jpql("i.title") + " like :contains escape '\\'"
                + "                      or " + AccentFold.jpql("i.subtitle") + " like :contains escape '\\'"
                + "                      or " + AccentFold.jpql("i.description") + " like :contains escape '\\'))))"
                + visibleJpql("owner.id");
        @SuppressWarnings("unchecked")
        List<Tuple> rows = bind(
                        em.createQuery(
                                "select t.publicId as template_public_id, owner.username as owner_username,"
                                        + " t.displayName as display_name, t.headline as headline,"
                                        + " t.bio as bio, t.photoUrl as photo_url" + where + orderBy,
                                Tuple.class),
                        p,
                        page,
                        size)
                .getResultList();
        List<PortfolioResult> content = rows.stream()
                .map(r -> new PortfolioResult(
                        toUuid(r.get("template_public_id")),
                        (String) r.get("owner_username"),
                        (String) r.get("display_name"),
                        (String) r.get("headline"),
                        (String) r.get("bio"),
                        (String) r.get("photo_url")))
                .toList();
        return page(content, page, size);
    }
}
