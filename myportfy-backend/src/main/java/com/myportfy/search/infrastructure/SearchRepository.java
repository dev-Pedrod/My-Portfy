package com.myportfy.search.infrastructure;

import com.myportfy.search.api.response.PortfolioResult;
import com.myportfy.search.api.response.PostResult;
import com.myportfy.search.api.response.SearchPage;
import com.myportfy.search.api.response.UserResult;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consultas da busca global. Ranking simples e previsível:
 * correspondência exata, depois prefixo, depois parcial;
 * postagens desempatam por recência. Somente colunas públicas
 * são projetadas (nunca e-mail/senha). LIKE escapado.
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

    private static String escapeLike(String term) {
        return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private Map<String, Object> params(String query) {
        String lower = query.toLowerCase();
        Map<String, Object> p = new HashMap<>();
        p.put("exact", lower);
        p.put("prefix", escapeLike(lower) + "%");
        p.put("contains", "%" + escapeLike(lower) + "%");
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
     */
    public SearchPage<UserResult> searchUsers(String query, int page, int size, long viewerId) {
        Map<String, Object> p = params(query);
        p.put("viewer", viewerId);
        @SuppressWarnings("unchecked")
        List<Tuple> rows = bind(
                        em.createNativeQuery(
                                "select u.public_id as user_public_id, u.username as user_username,"
                                        + " u.full_name as user_full_name,"
                                        + " u.profile_pictureurl as user_profile_pictureurl,"
                                        + " u.gender as user_gender, t.headline as template_headline,"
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
                                        + " and (lower(u.username) like :contains escape '\\'"
                                        + " or lower(u.full_name) like :contains escape '\\')"
                                        + " order by case when lower(u.username) = :exact then 0"
                                        + " when lower(u.username) like :prefix escape '\\' then 1"
                                        + " when lower(u.full_name) like :prefix escape '\\' then 2"
                                        + " else 3 end, u.username",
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

    public SearchPage<PostResult> searchPosts(String query, int page, int size, long viewerId) {
        Map<String, Object> p = params(query);
        p.put("viewer", viewerId);
        p.put("now", java.time.Instant.now());
        String where = " from _post post join post.author author"
                + " where (lower(post.title) like :contains escape '\\'"
                + " or lower(post.content) like :contains escape '\\'"
                + " or exists (select c from post.categories c where lower(c.name) like :contains escape '\\'))"
                + " and post.hiddenAt is null"
                + visibleJpql("author.id");
        @SuppressWarnings("unchecked")
        List<Tuple> rows = bind(
                        em.createQuery(
                                "select post.id as post_id, post.publicId as post_public_id, post.title as post_title,"
                                        + " post.content as post_content,"
                                        + " author.username as author_username,"
                                        + " author.fullName as author_full_name,"
                                        + " author.profilePictureURL as author_profile_pictureurl,"
                                        + " post.reactionCount as post_reaction_count,"
                                        + " post.commentCount as post_comment_count" + where
                                        + " order by case when lower(post.title) = :exact then 0"
                                        + " when lower(post.title) like :prefix escape '\\' then 1 else 2 end,"
                                        + " post.createdAt desc",
                                Tuple.class),
                        p,
                        page,
                        size)
                .getResultList();

        Map<Long, List<String>> categories = categoriesOf(
                rows.stream().limit(size).map(r -> (Long) r.get("post_id")).toList());
        List<PostResult> content = rows.stream()
                .map(r -> new PostResult(
                        (java.util.UUID) r.get("post_public_id"),
                        (String) r.get("post_title"),
                        (String) r.get("post_content"),
                        (String) r.get("author_username"),
                        (String) r.get("author_full_name"),
                        (String) r.get("author_profile_pictureurl"),
                        categories.getOrDefault((Long) r.get("post_id"), List.of()),
                        ((Number) r.get("post_reaction_count")).intValue(),
                        ((Number) r.get("post_comment_count")).intValue()))
                .toList();
        return page(content, page, size);
    }

    private Map<Long, List<String>> categoriesOf(List<Long> postIds) {
        Map<Long, List<String>> map = new HashMap<>();
        if (postIds.isEmpty()) return map;
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createQuery(
                        "select post.id as post_id, c.name as category_name"
                                + " from _post post join post.categories c"
                                + " where post.id in :ids order by c.name",
                        Tuple.class)
                .setHint("jakarta.persistence.query.timeout", QUERY_TIMEOUT_MS)
                .setParameter("ids", postIds)
                .getResultList();
        rows.forEach(r -> map.computeIfAbsent((Long) r.get("post_id"), k -> new ArrayList<>())
                .add((String) r.get("category_name")));
        return map;
    }

    public SearchPage<PortfolioResult> searchPortfolios(String query, int page, int size, long viewerId) {
        Map<String, Object> p = params(query);
        p.put("viewer", viewerId);
        p.put("now", java.time.Instant.now());
        String where = " from _template t join t.owner owner"
                + " where (lower(owner.username) like :contains escape '\\'"
                + " or lower(t.displayName) like :contains escape '\\'"
                + " or lower(t.headline) like :contains escape '\\'"
                + " or lower(t.bio) like :contains escape '\\'"
                + " or exists (select s from _portfolio_section s where s.template = t"
                + "   and (s.visible is null or s.visible = true)"
                + "   and (lower(s.title) like :contains escape '\\'"
                + "        or lower(s.text) like :contains escape '\\'"
                + "        or exists (select i from s.items i"
                + "                   where lower(i.title) like :contains escape '\\'"
                + "                      or lower(i.subtitle) like :contains escape '\\'"
                + "                      or lower(i.description) like :contains escape '\\'))))"
                + visibleJpql("owner.id");
        @SuppressWarnings("unchecked")
        List<Tuple> rows = bind(
                        em.createQuery(
                                "select t.publicId as template_public_id, owner.username as owner_username,"
                                        + " t.displayName as display_name, t.headline as headline,"
                                        + " t.bio as bio, t.photoUrl as photo_url" + where
                                        + " order by case when lower(owner.username) = :exact then 0"
                                        + " when lower(owner.username) like :prefix escape '\\' then 1"
                                        + " when lower(t.displayName) like :prefix escape '\\' then 2 else 3 end, owner.username",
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
