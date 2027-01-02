package com.myportfy.engagement.infrastructure;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Repository;

/**
 * Leituras de engagement em projecao, 1 query por pagina:
 * comentario + autor + contador de respostas + minha reacao no mesmo
 * SQL. A existencia do post/pai vem do LEFT JOIN a partir dele:
 * 0 linhas = nao existe (404), 1 linha com id nulo = existe e esta
 * vazio. Sem entidade no persistence context, sem N+1, sem COUNT
 * de paginacao (limit size+1 decide o nextCursor).
 */
@Repository
public class EngagementQueryRepository {

    @PersistenceContext
    private EntityManager em;

    public record CommentRow(
            Long id,
            java.util.UUID publicId,
            Long postId,
            Long parentId,
            java.util.UUID parentPublicId,
            int depth,
            String content,
            String imageUrl,
            AuthorResponse author,
            Instant createdAt,
            Instant editedAt,
            Instant deletedAt,
            long replyCount,
            int reactionCount,
            String myReaction,
            List<ReactionSummary> reactionSummary,
            double score,
            Instant hiddenAt,
            String parentAuthorUsername,
            Instant parentDeletedAt) {}

    public record ReactionRow(Long id, AuthorResponse user, String type, Instant createdAt) {}

    private static final String COMMENT_COLUMNS = "c.id as comment_id, c.public_id as comment_public_id,"
            + " c.post_id as comment_post_id,"
            + " c.parent_id as comment_parent_id, pc.public_id as comment_parent_public_id,"
            + " c.depth as comment_depth,"
            + " c.content as comment_content, c.image_url as comment_image_url,"
            + " c.created_at as comment_created_at, c.edited_at as comment_edited_at,"
            + " c.deleted_at as comment_deleted_at, c.reaction_count as comment_reaction_count,"
            // Autor enxuto (#925): sem a data de criação da conta do
            // autor e sem as expressões de silêncio/bloqueio por linha.
            + " a.public_id as author_public_id,"
            + " a.username as author_username, a.full_name as author_full_name,"
            + " a.profile_pictureurl as author_profile_pictureurl, a.gender as author_gender,"
            + " a.avatar_choice as author_avatar_choice,"
            + " pa.username as parent_author_username, pc.deleted_at as parent_deleted_at,"
            + " (select count(*) from post_comments r where r.root_id = c.id and r.id <> c.id"
            + " and r.deleted_at is null and (r.hidden_at is null or r.author_id = :me)"
            // Resposta de conta desativada não conta (#833, régua da
            // #802): o comentário segue listado sem autor, mas não
            // soma no contador — mesma régua da visibilidade abaixo.
            + " and exists (select 1 from _user ru where ru.id = r.author_id"
            + " and ru.disabled_at is null)) as reply_count,"
            + " mr.type as my_reaction,"
            + FeedQueryRepository.reactionSummaryExpr("comment_reactions", "comment_id", "c.id")
            + " as reaction_summary"
            + ", c.hidden_at as comment_hidden_at";

    private static final String COMMENT_JOINS = " left join _user a on a.id = c.author_id and a.disabled_at is null"
            + " left join post_comments pc on pc.id = c.parent_id"
            // Autor respondido (replyTo): sem filtro de desativação —
            // a atribuição da resposta sobrevive à conta desativada,
            // como a menção aponta para o perfil mesmo assim.
            + " left join _user pa on pa.id = pc.author_id"
            + " left join comment_reactions mr"
            + " on mr.comment_id = c.id and mr.user_id = :me";

    /**
     * Comentário removido só aparece se sustenta resposta viva de
     * quem lê (#803): resposta viva = não removida e não oculta para
     * o leitor (oculta pela moderação continua viva para o próprio
     * autor). Raiz olha o fio inteiro (root_id); resposta olha só as
     * filhas diretas (parent_id) — é a âncora da resposta seguinte.
     *
     * <p>Resposta de conta desativada não sustenta lápide (#833):
     * sem isso, uma raiz removida sustentada só por resposta de
     * desativado apareceria como lápide com {@code reply_count = 0},
     * incoerente com o contador, que também a ignora.</p>
     */
    private static final String ROOT_DELETED_VISIBLE = " and (c.deleted_at is null or exists ("
            + "select 1 from post_comments r where r.root_id = c.id and r.id <> c.id"
            + " and r.deleted_at is null and (r.hidden_at is null or r.author_id = :me)"
            + " and exists (select 1 from _user ru where ru.id = r.author_id"
            + " and ru.disabled_at is null)))";

    private static final String THREAD_DELETED_VISIBLE = " and (c.deleted_at is null or exists ("
            + "select 1 from post_comments r where r.deleted_at is null"
            + " and (r.hidden_at is null or r.author_id = :me)"
            + " and exists (select 1 from _user ru where ru.id = r.author_id"
            + " and ru.disabled_at is null)"
            + " and ((c.parent_id is null and r.root_id = c.id and r.id <> c.id)"
            + " or (c.parent_id is not null and r.parent_id = c.id))))";

    /** Raizes recentes-primeiro (keyset asc). Null = post inexistente. */
    public List<CommentRow> roots(long me, java.util.UUID postPublicId, Instant cursorAt, long cursorId, int limit) {
        String sql = "select " + COMMENT_COLUMNS + ", 0 as comment_score"
                + " from _post p"
                + " left join post_comments c on c.post_id = p.id"
                + " and c.parent_id is null"
                // Silenciado/bloqueado some da thread de quem olha;
                // ocultado pela moderação só o autor vê (com aviso).
                + " and (c.hidden_at is null or c.author_id = :me)"
                + ROOT_DELETED_VISIBLE
                + " and " + BlockMuteSql.authorVisible("c.author_id")
                + " and (c.created_at > :cursorAt"
                + " or (c.created_at = :cursorAt and c.id > :cursorId))"
                + COMMENT_JOINS
                // Bloqueio com o autor do post esconde a thread (404).
                + " where p.public_id = :postPublicId"
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by c.created_at asc, c.id asc limit :limit";
        return CommentRowMapping.commentRows(em.createNativeQuery(sql, Tuple.class)
                .setParameter("me", me)
                .setParameter("postPublicId", postPublicId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit));
    }

    /** Raizes por relevancia: reacoes decaindo com a idade (score/hora). */
    public List<CommentRow> rootsByRelevance(
            long me, java.util.UUID postPublicId, double cursorScore, long cursorId, int limit) {
        String score = "(c.reaction_count * 1.0 / power("
                + "(extract(epoch from now()) - extract(epoch from c.created_at))"
                + " / 3600.0 + 2, 1.5))";
        String sql = "select " + COMMENT_COLUMNS + ", " + score + " as comment_score"
                + " from _post p"
                + " left join post_comments c on c.post_id = p.id"
                + " and c.parent_id is null"
                + " and (c.hidden_at is null or c.author_id = :me)"
                + ROOT_DELETED_VISIBLE
                + " and " + BlockMuteSql.authorVisible("c.author_id")
                + " and (" + score + " < :cursorScore"
                + " or (" + score + " = :cursorScore and c.id > :cursorId))"
                + COMMENT_JOINS
                + " where p.public_id = :postPublicId"
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by " + score + " desc, c.id asc limit :limit";
        return CommentRowMapping.commentRows(em.createNativeQuery(sql, Tuple.class)
                .setParameter("me", me)
                .setParameter("postPublicId", postPublicId)
                .setParameter("cursorScore", cursorScore)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit));
    }

    /**
     * Fio inteiro e plano de um comentário âncora (#606): todos os
     * comentários com root_id = raiz da âncora (a raiz inclusive),
     * ordem (created_at, id), keyset — 1 query por página no índice
     * (root_id, created_at, id). Null = âncora/post inexistente.
     * Âncora ocultada pela moderação é inexistente para quem não é
     * o autor dela (mesmo oráculo de antes: o null cai no fallback).
     */
    public List<CommentRow> replies(
            long me,
            java.util.UUID postPublicId,
            java.util.UUID anchorPublicId,
            Instant cursorAt,
            long cursorId,
            int limit) {
        String sql = "select " + COMMENT_COLUMNS + ", 0 as comment_score"
                + " from post_comments anchor"
                + " join _post p on p.id = anchor.post_id"
                + " left join post_comments c on c.root_id = coalesce(anchor.root_id, anchor.id)"
                + " and (c.hidden_at is null or c.author_id = :me)"
                + THREAD_DELETED_VISIBLE
                + " and " + BlockMuteSql.authorVisible("c.author_id")
                + " and (c.created_at > :cursorAt"
                + " or (c.created_at = :cursorAt and c.id > :cursorId))"
                + COMMENT_JOINS
                + " where anchor.public_id = :anchorPublicId and p.public_id = :postPublicId"
                + " and (p.hidden_at is null or p.user_id = :me)"
                + " and (anchor.hidden_at is null"
                + " or anchor.author_id = :me)"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by c.created_at asc, c.id asc limit :limit";
        return CommentRowMapping.commentRows(em.createNativeQuery(sql, Tuple.class)
                .setParameter("me", me)
                .setParameter("postPublicId", postPublicId)
                .setParameter("anchorPublicId", anchorPublicId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit));
    }

    /**
     * Comentario mais relevante de cada post da pagina, numa query so
     * (window function por post): o feed pre-carrega a previa sem N+1
     * e sem inchar a projecao do feed. Mesmo score da ordenacao
     * "relevant" (reacoes decaindo com a idade); oculto/silenciado/
     * bloqueado e post oculto de terceiro ficam fora.
     */
    public List<CommentRow> topComments(long me, Collection<Long> postIds) {
        String score = "(reaction_count * 1.0 / power("
                + "(extract(epoch from now()) - extract(epoch from created_at))"
                + " / 3600.0 + 2, 1.5))";
        String sql = "select " + COMMENT_COLUMNS + ", 0 as comment_score"
                + " from (select c2.id, row_number() over ("
                + " partition by c2.post_id order by "
                + score.replace("reaction_count", "c2.reaction_count").replace("created_at", "c2.created_at")
                + " desc, c2.id asc) as rn"
                + " from post_comments c2 join _post p on p.id = c2.post_id"
                + " where c2.post_id in (:postIds) and c2.parent_id is null"
                + " and c2.deleted_at is null"
                + " and (c2.hidden_at is null or c2.author_id = :me)"
                + " and (p.hidden_at is null or p.user_id = :me)"
                + " and " + BlockMuteSql.authorVisible("c2.author_id")
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id")
                + ") ranked"
                + " join post_comments c on c.id = ranked.id"
                + COMMENT_JOINS
                + " where ranked.rn = 1";
        List<CommentRow> rows = CommentRowMapping.commentRows(
                em.createNativeQuery(sql, Tuple.class).setParameter("me", me).setParameter("postIds", postIds));
        return rows == null ? List.of() : rows;
    }

    /** A página do "quem reagiu" e os grupos do post inteiro, na mesma query. */
    public record ReactionListData(List<ReactionRow> rows, List<ReactionSummary> groups) {}

    /**
     * Quem reagiu (keyset desc; com {@code typeFilter}, só o grupo
     * daquele emoji — o cursor anda dentro do grupo). Os grupos do
     * post (emoji + contagem cheia, mesma visibilidade da lista) vêm
     * como coluna agregada da mesma query: é o que alimenta os chips
     * da folha de reações sem segunda query. Null = post inexistente.
     */
    public ReactionListData reactions(
            long me, java.util.UUID postPublicId, Instant cursorAt, long cursorId, int limit, String typeFilter) {
        // Quem reagiu com autor enxuto (#925): sem a data de criação
        // da conta e sem as expressões de silêncio/bloqueio por linha —
        // a folha não lê nenhum dos dois.
        String sql = "select r.id as reaction_id, r.type as reaction_type,"
                + " r.created_at as reaction_created_at,"
                + " u.public_id as user_public_id,"
                + " u.username as user_username, u.full_name as user_full_name,"
                + " u.profile_pictureurl as user_profile_pictureurl, u.gender as user_gender,"
                + " u.avatar_choice as user_avatar_choice,"
                + " " + reactionGroupsExpr()
                + " from _post p"
                + " left join post_reactions r on r.post_id = p.id"
                + " and " + BlockMuteSql.authorVisible("r.user_id")
                // Ator desativado fora no SQL, antes do limit (#832,
                // régua da #802): filtrar depois, em Java, encolhia a
                // página e o cursor perdia reações ativas.
                + " and exists (select 1 from _user ru where ru.id = r.user_id"
                + " and ru.disabled_at is null)"
                + " and (r.created_at < :cursorAt"
                + " or (r.created_at = :cursorAt and r.id < :cursorId))"
                + " and (cast(:typeFilter as text) is null or r.type = cast(:typeFilter as text))"
                + " left join _user u on u.id = r.user_id and u.disabled_at is null"
                + " where p.public_id = :postPublicId"
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by r.created_at desc, r.id desc limit :limit";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("me", me)
                .setParameter("postPublicId", postPublicId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .setParameter("typeFilter", typeFilter)
                .getResultList();
        if (rows.isEmpty()) {
            return null;
        }
        List<ReactionSummary> groups =
                FeedQueryRepository.parseReactionSummary((String) rows.get(0).get("reaction_groups"));
        List<ReactionRow> list = rows.stream()
                .filter(row -> row.get("reaction_id") != null)
                .map(row -> new ReactionRow(
                        ((Number) row.get("reaction_id")).longValue(),
                        CommentRowMapping.author(row, "user"),
                        (String) row.get("reaction_type"),
                        CommentRowMapping.toInstant(row.get("reaction_created_at"))))
                .toList();
        return new ReactionListData(list, groups);
    }

    /**
     * Grupos do post como CSV de pares ("emoji:3,emoji:1"), na mesma forma
     * e visibilidade da projeção do feed ({@link FeedQueryRepository#reactionSummaryExpr}),
     * mas com a visibilidade de ator do "quem reagiu" (bloqueio e
     * silêncio de quem lê também escondem o grupo).
     */
    private static String reactionGroupsExpr() {
        // #1224: o filtro do post mora dentro da subconsulta: antes
        // ela agregava post_reactions inteira por post_id e só
        // descartava os outros posts no fim, então cada abertura do
        // "quem reagiu" varria e agrupava a tabela toda. O id vem de
        // uma subconsulta pelo publicId (parâmetro da query) em vez
        // de correlação com o p externo: correlação atravessando a
        // tabela derivada não resolve no H2 dos testes.
        return "(select string_agg(g.type || ':' || g.cnt, ',') from (select type, count(*) as cnt"
                + " from post_reactions r"
                + " where r.post_id = (select id from _post where public_id = :postPublicId)"
                + " and exists (select 1 from _user ru where ru.id = r.user_id and ru.disabled_at is null)"
                + " and " + BlockMuteSql.authorVisible("r.user_id")
                + " group by type) g) as reaction_groups";
    }

    public static Instant toInstant(Object value) {
        return CommentRowMapping.toInstant(value);
    }
}
