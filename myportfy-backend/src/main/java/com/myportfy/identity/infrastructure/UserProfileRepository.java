package com.myportfy.identity.infrastructure;

import com.myportfy.content.api.CategoryDto;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.api.UserProfileDtos.ActivityDto;
import com.myportfy.identity.domain.Gender;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Perfil público social em SQL nativo de projeção, sem entidade nem
 * N+1. Orçamentos: cabeçalho 1 query, posts 1 query, interações
 * 1 query (o endpoint do perfil soma cabeçalho + posts recentes = 2).
 * Paginação keyset sem COUNT e sem OFFSET; o dono entra por LEFT
 * JOIN para distinguir usuário inexistente (404) de lista vazia ou
 * escondida por bloqueio/privacidade, tudo na mesma query.
 */
@Repository
public class UserProfileRepository {

    @PersistenceContext
    private EntityManager em;

    /** Cabeçalho sem os posts recentes (montados pelo service). */
    public record ProfileHeader(
            Long id, String username, String fullName,
            String profilePictureURL, String gender, String headline,
            long followerCount, long followingCount, long postCount,
            boolean followedByMe, boolean mutedByMe, boolean blockedByMe,
            boolean postsVisible, boolean showInteractions) {
    }

    /** 1 query: usuário + headline do portfólio + contadores + estados. */
    public Optional<ProfileHeader> header(String username, long viewerId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select u.id, u.username, u.full_name,"
                                + " u.profile_pictureurl, u.gender, t.headline,"
                                + " (select count(*) from user_follow f"
                                + " where f.following_id = u.id),"
                                + " (select count(*) from user_follow f"
                                + " where f.follower_id = u.id),"
                                + " (select count(*) from _post p"
                                + " where p.user_id = u.id),"
                                + " case when exists (select 1 from user_follow f"
                                + " where f.follower_id = :viewer"
                                + " and f.following_id = u.id)"
                                + " then true else false end,"
                                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + ","
                                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer") + ","
                                + " case when " + BlockMuteSql.noBlockEitherWay("u.id", ":viewer")
                                + " then true else false end,"
                                + " u.show_interactions"
                                + " from _user u"
                                + " left join _template t on t.owner_id = u.id"
                                + " where lower(u.username) = lower(:username)"
                                + " and u.disabled_at is null")
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .getResultList();
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        Object[] row = rows.get(0);
        return Optional.of(new ProfileHeader(
                ((Number) row[0]).longValue(),
                (String) row[1],
                (String) row[2],
                (String) row[3],
                (String) row[4],
                (String) row[5],
                ((Number) row[6]).longValue(),
                ((Number) row[7]).longValue(),
                ((Number) row[8]).longValue(),
                Boolean.TRUE.equals(row[9]),
                Boolean.TRUE.equals(row[10]),
                Boolean.TRUE.equals(row[11]),
                Boolean.TRUE.equals(row[12]),
                Boolean.TRUE.equals(row[13])));
    }

    /** Resultado distingue 404 (sem dono) de vazio/escondido. */
    public record PostList(boolean userExists, List<PostGetDto> items) {
    }

    /**
     * Posts do dono, recentes primeiro, keyset (created_at, id) pelo
     * índice idx_post_user_created_at_id. Bloqueio em qualquer direção
     * esconde a lista (silenciado vê tudo ao entrar direto); a mesma
     * projeção do feed traz autor, categorias e minha reação.
     */
    public PostList posts(String username, long viewerId,
                          LocalDateTime cursorAt, long cursorId, int limit) {
        String inner = "select p.id from _post p"
                + " join _user owner on owner.id = p.user_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " and (p.created_at < :cursorAt"
                + " or (p.created_at = :cursorAt and p.id < :cursorId))"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":viewer")
                + " order by p.created_at desc, p.id desc limit :limit";
        String sql = "select owner.id,"
                + " p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.description, p.imageurl,"
                + " p.reaction_count, p.comment_count,"
                + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                + " mr.type,"
                + " c.id, c.created_at, c.updated_at, c.disabled_at, c.name,"
                + FeedQueryRepository.reactionTypesExpr(
                        "post_reactions", "post_id", "p.id")
                + ", case when mf.follower_id is null then false else true end"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":viewer")
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":viewer")
                + " from _user owner"
                + " left join (" + inner + ") page on true"
                + " left join _post p on p.id = page.id"
                + " left join _user a on a.id = p.user_id"
                + " and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id"
                + " and mr.user_id = :viewer"
                + " left join user_follow mf on mf.follower_id = :viewer"
                + " and mf.following_id = p.user_id"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " order by p.created_at desc, p.id desc, c.name asc";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        if (rows.isEmpty()) {
            return new PostList(false, List.of());
        }
        Map<Long, PostGetDto> byId = new LinkedHashMap<>();
        for (Object[] row : rows) {
            if (row[1] == null) {
                continue;
            }
            Long postId = ((Number) row[1]).longValue();
            PostGetDto dto = byId.computeIfAbsent(postId, id -> toPostDto(row));
            if (row[20] != null) {
                CategoryDto category = new CategoryDto();
                category.setId(((Number) row[20]).longValue());
                category.setCreatedAt(
                        FeedQueryRepository.toLocalDateTime(row[21]));
                category.setUpdatedAt(
                        FeedQueryRepository.toLocalDateTime(row[22]));
                category.setDisabledAt(
                        FeedQueryRepository.toLocalDateTime(row[23]));
                category.setName((String) row[24]);
                dto.getCategories().add(category);
            }
        }
        return new PostList(true, new ArrayList<>(byId.values()));
    }

    private PostGetDto toPostDto(Object[] row) {
        PostGetDto dto = new PostGetDto();
        dto.setId(((Number) row[1]).longValue());
        dto.setCreatedAt(FeedQueryRepository.toLocalDateTime(row[2]));
        dto.setUpdatedAt(FeedQueryRepository.toLocalDateTime(row[3]));
        dto.setDisabledAt(FeedQueryRepository.toLocalDateTime(row[4]));
        dto.setTitle((String) row[5]);
        dto.setContent((String) row[6]);
        dto.setDescription((String) row[7]);
        dto.setImageURL((String) row[8]);
        dto.setReactionCount(((Number) row[9]).intValue());
        dto.setCommentCount(((Number) row[10]).intValue());
        if (row[11] != null) {
            dto.setAuthor(new UserGetDto(
                    ((Number) row[11]).longValue(),
                    FeedQueryRepository.toLocalDateTime(row[12]),
                    FeedQueryRepository.toLocalDateTime(row[13]),
                    FeedQueryRepository.toLocalDateTime(row[14]),
                    (String) row[15], (String) row[16], (String) row[17],
                    row[18] == null ? null : Gender.valueOf((String) row[18])));
            dto.getAuthor().setFollowedByMe(Boolean.TRUE.equals(row[26]));
            dto.getAuthor().setMutedByMe(Boolean.TRUE.equals(row[27]));
            dto.getAuthor().setBlockedByMe(Boolean.TRUE.equals(row[28]));
        }
        String myReaction = (String) row[19];
        dto.setReactedByMe(myReaction != null);
        dto.setMyReactionType(myReaction);
        dto.setReactionTypes(
                FeedQueryRepository.parseReactionTypes((String) row[25]));
        return dto;
    }

    /** Resultado distingue 404 (sem dono) de vazio/escondido. */
    public record ActivityList(boolean userExists, List<ActivityDto> items) {
    }

    /**
     * Interações do dono, recentes primeiro, keyset (created_at, id)
     * pelo índice idx_user_activity_actor, com join mínimo para título
     * do post e nome do usuário alvo. Privacidade na query: desligado
     * retorna vazio para terceiros (dono continua vendo) e bloqueio
     * em qualquer direção esconde. Post excluído ou autor desativado
     * some da lista sem erro.
     */
    public ActivityList activity(String username, long viewerId,
                                 Instant cursorAt, long cursorId, int limit) {
        String inner = "select a.id from user_activity a"
                + " join _user owner on owner.id = a.actor_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " and (a.created_at < :cursorAt"
                + " or (a.created_at = :cursorAt and a.id < :cursorId))"
                + " and (owner.show_interactions = true"
                + " or owner.id = :viewer)"
                + " and " + BlockMuteSql.noBlockEitherWay("owner.id", ":viewer")
                + " and (a.target_post_id is null or exists ("
                + " select 1 from _post p where p.id = a.target_post_id))"
                + " and (a.target_user_id is null or exists ("
                + " select 1 from _user tu where tu.id = a.target_user_id"
                + " and tu.disabled_at is null))"
                + " order by a.created_at desc, a.id desc limit :limit";
        String sql = "select owner.id, a.id, a.type, a.created_at,"
                + " a.target_post_id, p.title, pa.username,"
                + " a.target_user_id, tu.username, tu.full_name,"
                + " tu.profile_pictureurl"
                + " from _user owner"
                + " left join (" + inner + ") page on true"
                + " left join user_activity a on a.id = page.id"
                + " left join _post p on p.id = a.target_post_id"
                + " left join _user pa on pa.id = p.user_id"
                + " left join _user tu on tu.id = a.target_user_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " order by a.created_at desc, a.id desc";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        if (rows.isEmpty()) {
            return new ActivityList(false, List.of());
        }
        List<ActivityDto> items = new ArrayList<>();
        for (Object[] row : rows) {
            if (row[1] == null) {
                continue;
            }
            items.add(new ActivityDto(
                    ((Number) row[1]).longValue(),
                    (String) row[2],
                    toInstant(row[3]),
                    row[4] == null ? null : ((Number) row[4]).longValue(),
                    (String) row[5],
                    (String) row[6],
                    row[7] == null ? null : ((Number) row[7]).longValue(),
                    (String) row[8],
                    (String) row[9],
                    (String) row[10]));
        }
        return new ActivityList(true, items);
    }

    private static Instant toInstant(Object value) {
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
        throw new IllegalStateException(
                "Tipo de timestamp inesperado: " + value.getClass());
    }
}
