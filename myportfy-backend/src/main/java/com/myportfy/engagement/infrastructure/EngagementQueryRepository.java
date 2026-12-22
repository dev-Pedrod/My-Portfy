package com.myportfy.engagement.infrastructure;

import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.domain.Gender;
import com.myportfy.identity.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;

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

    public record CommentRow(Long id, Long postId, Long parentId, int depth,
                             String content, String imageUrl, UserGetDto author,
                             Instant createdAt, Instant editedAt, Instant deletedAt,
                             long replyCount, int reactionCount,
                             String myReactionType,
                             List<String> reactionTypes, double score,
                             Instant hiddenAt) {
    }

    public record ReactionRow(Long id, UserGetDto user, String type,
                              Instant createdAt) {
    }

    private static final String COMMENT_COLUMNS =
            "c.id, c.post_id, c.parent_id, c.depth, c.content, c.image_url,"
                    + " c.created_at, c.edited_at, c.deleted_at, c.reaction_count,"
                    + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                    + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                    + " (select count(*) from post_comments r where r.parent_id = c.id),"
                    + " mr.type,"
                    + FeedQueryRepository.reactionTypesExpr(
                            "comment_reactions", "comment_id", "c.id")
                    + ", " + BlockMuteSql.mutedByMeExpr("c.author_id")
                    + ", " + BlockMuteSql.blockedByMeExpr("c.author_id")
                    + ", c.hidden_at";

    private static final String COMMENT_JOINS =
            " left join _user a on a.id = c.author_id and a.disabled_at is null"
                    + " left join comment_reactions mr"
                    + " on mr.comment_id = c.id and mr.user_id = :me";

    /** Raizes recentes-primeiro (keyset asc). Null = post inexistente. */
    public List<CommentRow> roots(long me, long postId, Instant cursorAt,
                                  long cursorId, int limit) {
        String sql = "select " + COMMENT_COLUMNS + ", 0"
                + " from _post p"
                + " left join post_comments c on c.post_id = p.id"
                + " and c.parent_id is null"
                // Silenciado/bloqueado some da thread de quem olha;
                // ocultado pela moderação só o autor vê (com aviso).
                + " and (c.hidden_at is null or c.author_id = :me)"
                + " and " + BlockMuteSql.authorVisible("c.author_id")
                + " and (c.created_at > :cursorAt"
                + " or (c.created_at = :cursorAt and c.id > :cursorId))"
                + COMMENT_JOINS
                // Bloqueio com o autor do post esconde a thread (404).
                + " where p.id = :postId"
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by c.created_at asc, c.id asc limit :limit";
        return commentRows(em.createNativeQuery(sql)
                .setParameter("me", me)
                .setParameter("postId", postId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit));
    }

    /** Raizes por relevancia: reacoes decaindo com a idade (score/hora). */
    public List<CommentRow> rootsByRelevance(long me, long postId,
                                             double cursorScore, long cursorId,
                                             int limit) {
        String score = "(c.reaction_count * 1.0 / power("
                + "(extract(epoch from now()) - extract(epoch from c.created_at))"
                + " / 3600.0 + 2, 1.5))";
        String sql = "select " + COMMENT_COLUMNS + ", " + score
                + " from _post p"
                + " left join post_comments c on c.post_id = p.id"
                + " and c.parent_id is null"
                + " and (c.hidden_at is null or c.author_id = :me)"
                + " and " + BlockMuteSql.authorVisible("c.author_id")
                + " and (" + score + " < :cursorScore"
                + " or (" + score + " = :cursorScore and c.id > :cursorId))"
                + COMMENT_JOINS
                + " where p.id = :postId"
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by " + score + " desc, c.id asc limit :limit";
        return commentRows(em.createNativeQuery(sql)
                .setParameter("me", me)
                .setParameter("postId", postId)
                .setParameter("cursorScore", cursorScore)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit));
    }

    /** Respostas de um pai (keyset asc). Null = pai/post inexistente. */
    public List<CommentRow> replies(long me, long postId, long parentId,
                                    Instant cursorAt, long cursorId, int limit) {
        String sql = "select " + COMMENT_COLUMNS + ", 0"
                + " from post_comments parent"
                + " join _post p on p.id = parent.post_id"
                + " left join post_comments c on c.parent_id = parent.id"
                + " and c.post_id = :postId"
                + " and (c.hidden_at is null or c.author_id = :me)"
                + " and " + BlockMuteSql.authorVisible("c.author_id")
                + " and (c.created_at > :cursorAt"
                + " or (c.created_at = :cursorAt and c.id > :cursorId))"
                + COMMENT_JOINS
                + " where parent.id = :parentId and parent.post_id = :postId"
                + " and (p.hidden_at is null or p.user_id = :me)"
                + " and (parent.hidden_at is null"
                + " or parent.author_id = :me)"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by c.created_at asc, c.id asc limit :limit";
        return commentRows(em.createNativeQuery(sql)
                .setParameter("me", me)
                .setParameter("postId", postId)
                .setParameter("parentId", parentId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit));
    }

    /**
     * Primeiras respostas de todas as raizes da pagina numa query so:
     * a window function corta por pai no banco (Postgres e H2), e o
     * join externo ja traz autor/contador/minha reacao de cada uma.
     */
    public List<CommentRow> firstReplies(long me, Collection<Long> rootIds,
                                         int perRoot) {
        String sql = "select " + COMMENT_COLUMNS + ", 0"
                + " from (select id, row_number() over ("
                + " partition by parent_id order by created_at asc, id asc) as rn"
                + " from post_comments where parent_id in (:rootIds)"
                + " and (hidden_at is null or author_id = :me)"
                + " and " + BlockMuteSql.authorVisible("author_id")
                + ") ranked"
                + " join post_comments c on c.id = ranked.id"
                + COMMENT_JOINS
                + " where ranked.rn <= :perRoot"
                + " order by c.parent_id asc, c.created_at asc, c.id asc";
        List<CommentRow> rows = commentRows(em.createNativeQuery(sql)
                .setParameter("me", me)
                .setParameter("rootIds", rootIds)
                .setParameter("perRoot", perRoot));
        // Sem sentinela aqui: nenhuma resposta e lista vazia, nao 404.
        return rows == null ? List.of() : rows;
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
        String sql = "select " + COMMENT_COLUMNS + ", 0"
                + " from (select c2.id, row_number() over ("
                + " partition by c2.post_id order by "
                + score.replace("reaction_count", "c2.reaction_count")
                        .replace("created_at", "c2.created_at")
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
        List<CommentRow> rows = commentRows(em.createNativeQuery(sql)
                .setParameter("me", me)
                .setParameter("postIds", postIds));
        return rows == null ? List.of() : rows;
    }

    /** Quem reagiu (keyset desc). Null = post inexistente. */
    public List<ReactionRow> reactions(long me, long postId, Instant cursorAt,
                                       long cursorId, int limit) {
        String sql = "select r.id, r.type, r.created_at,"
                + " u.id, u.created_at, u.updated_at, u.disabled_at,"
                + " u.username, u.full_name, u.profile_pictureurl, u.gender,"
                + " " + BlockMuteSql.mutedByMeExpr("r.user_id") + ","
                + " " + BlockMuteSql.blockedByMeExpr("r.user_id")
                + " from _post p"
                + " left join post_reactions r on r.post_id = p.id"
                + " and " + BlockMuteSql.authorVisible("r.user_id")
                + " and (r.created_at < :cursorAt"
                + " or (r.created_at = :cursorAt and r.id < :cursorId))"
                + " left join _user u on u.id = r.user_id and u.disabled_at is null"
                + " where p.id = :postId"
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by r.created_at desc, r.id desc limit :limit";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("me", me)
                .setParameter("postId", postId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        if (rows.isEmpty()) {
            return null;
        }
        return rows.stream()
                .filter(row -> row[0] != null)
                .map(row -> new ReactionRow(
                        ((Number) row[0]).longValue(),
                        author(row, 3, 11, 12),
                        (String) row[1],
                        toInstant(row[2])))
                .toList();
    }

    @SuppressWarnings("unchecked")
    private List<CommentRow> commentRows(Query query) {
        List<Object[]> rows = query.getResultList();
        if (rows.isEmpty()) {
            return null;
        }
        return rows.stream()
                .filter(row -> row[0] != null)
                .map(EngagementQueryRepository::commentRow)
                .toList();
    }

    private static CommentRow commentRow(Object[] row) {
        return new CommentRow(
                ((Number) row[0]).longValue(),
                ((Number) row[1]).longValue(),
                row[2] == null ? null : ((Number) row[2]).longValue(),
                ((Number) row[3]).intValue(),
                (String) row[4],
                (String) row[5],
                author(row, 10, 21, 22),
                toInstant(row[6]),
                toInstant(row[7]),
                toInstant(row[8]),
                ((Number) row[18]).longValue(),
                ((Number) row[9]).intValue(),
                (String) row[19],
                FeedQueryRepository.parseReactionTypes((String) row[20]),
                row[24] == null ? 0 : ((Number) row[24]).doubleValue(),
                toInstant(row[23]));
    }

    private static UserGetDto author(Object[] row, int offset,
                                     int mutedIndex, int blockedIndex) {
        if (row[offset] == null) {
            return null;
        }
        UserGetDto dto = new UserGetDto(
                ((Number) row[offset]).longValue(),
                FeedQueryRepository.toLocalDateTime(row[offset + 1]),
                FeedQueryRepository.toLocalDateTime(row[offset + 2]),
                FeedQueryRepository.toLocalDateTime(row[offset + 3]),
                (String) row[offset + 4],
                (String) row[offset + 5],
                (String) row[offset + 6],
                row[offset + 7] == null ? null
                        : Gender.valueOf((String) row[offset + 7]));
        dto.setMutedByMe(Boolean.TRUE.equals(row[mutedIndex]));
        dto.setBlockedByMe(Boolean.TRUE.equals(row[blockedIndex]));
        return dto;
    }

    /**
     * Colunas Instant gravadas pelo Hibernate como timestamp UTC;
     * normaliza o retorno nativo (H2 x Postgres) de volta para Instant.
     */
    public static Instant toInstant(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof OffsetDateTime offset) {
            return offset.toInstant();
        }
        LocalDateTime local = FeedQueryRepository.toLocalDateTime(value);
        return local.toInstant(ZoneOffset.UTC);
    }
}
