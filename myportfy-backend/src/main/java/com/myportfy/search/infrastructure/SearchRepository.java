package com.myportfy.search.infrastructure;

import com.myportfy.search.api.response.PortfolioResult;
import com.myportfy.search.api.response.PostResult;
import com.myportfy.search.api.response.SearchPage;
import com.myportfy.search.api.response.UserResult;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;

/**
 * Consultas da busca global. Ranking simples e previsível:
 * correspondência exata, depois prefixo, depois parcial;
 * postagens desempatam por recência. Somente colunas públicas
 * são projetadas (nunca e-mail/senha). LIKE escapado.
 */
@Repository
public class SearchRepository {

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
        return new SearchPage<>(hasNext ? content.subList(0, size) : content, page, size, hasNext);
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
        List<Object[]> rows = bind(
                        em.createNativeQuery("select u.id, u.username, u.full_name, u.profile_pictureurl,"
                                + " u.gender, t.headline,"
                                + " case when mf.follower_id is null then false else true end,"
                                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + ","
                                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer")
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
                                + " else 3 end, u.username"),
                        p,
                        page,
                        size)
                .getResultList();
        List<UserResult> content = rows.stream()
                .map(r -> new UserResult(
                        ((Number) r[0]).longValue(),
                        (String) r[1],
                        (String) r[2],
                        (String) r[3],
                        (String) r[4],
                        (String) r[5],
                        Boolean.TRUE.equals(r[6]),
                        Boolean.TRUE.equals(r[7]),
                        Boolean.TRUE.equals(r[8])))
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
        List<Object[]> rows = bind(
                        em.createQuery("select post.id, post.title, post.content, post.ImageURL,"
                                + " author.username, author.fullName, author.profilePictureURL,"
                                + " post.reactionCount, post.commentCount, post.createdAt" + where
                                + " order by case when lower(post.title) = :exact then 0"
                                + " when lower(post.title) like :prefix escape '\\' then 1 else 2 end,"
                                + " post.createdAt desc"),
                        p,
                        page,
                        size)
                .getResultList();

        Map<Long, List<String>> categories =
                categoriesOf(rows.stream().limit(size).map(r -> (Long) r[0]).toList());
        List<PostResult> content = rows.stream()
                .map(r -> new PostResult(
                        (Long) r[0],
                        (String) r[1],
                        (String) r[2],
                        (String) r[3],
                        (String) r[4],
                        (String) r[5],
                        (String) r[6],
                        categories.getOrDefault((Long) r[0], List.of()),
                        ((Number) r[7]).intValue(),
                        ((Number) r[8]).intValue(),
                        (LocalDateTime) r[9]))
                .toList();
        return page(content, page, size);
    }

    private Map<Long, List<String>> categoriesOf(List<Long> postIds) {
        Map<Long, List<String>> map = new HashMap<>();
        if (postIds.isEmpty()) return map;
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createQuery(
                        "select post.id, c.name from _post post join post.categories c where post.id in :ids order by c.name")
                .setParameter("ids", postIds)
                .getResultList();
        rows.forEach(
                r -> map.computeIfAbsent((Long) r[0], k -> new ArrayList<>()).add((String) r[1]));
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
        List<Object[]> rows = bind(
                        em.createQuery(
                                "select t.id, owner.username, t.displayName, t.headline, t.bio, t.photoUrl" + where
                                        + " order by case when lower(owner.username) = :exact then 0"
                                        + " when lower(owner.username) like :prefix escape '\\' then 1"
                                        + " when lower(t.displayName) like :prefix escape '\\' then 2 else 3 end, owner.username"),
                        p,
                        page,
                        size)
                .getResultList();
        List<PortfolioResult> content = rows.stream()
                .map(r -> new PortfolioResult(
                        (Long) r[0], (String) r[1], (String) r[2], (String) r[3], (String) r[4], (String) r[5]))
                .toList();
        return page(content, page, size);
    }
}
