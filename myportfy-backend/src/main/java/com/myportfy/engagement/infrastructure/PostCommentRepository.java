package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.domain.PostComment;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface PostCommentRepository extends JpaRepository<PostComment, Long> {

    /** Resolução do identificador público opaco (#571) para as rotas. */
    java.util.Optional<PostComment> findByPublicId(java.util.UUID publicId);

    @Query(
            "select c from PostComment c join fetch c.author left join fetch c.parent where c.post.id=:postId and c.parent is null and (c.createdAt>:cursorAt or (c.createdAt=:cursorAt and c.id>:cursorId)) order by c.createdAt asc,c.id asc")
    List<PostComment> findRoots(
            @Param("postId") Long postId,
            @Param("cursorAt") Instant cursorAt,
            @Param("cursorId") Long cursorId,
            Pageable pageable);

    @Query(
            "select c from PostComment c join fetch c.author left join fetch c.parent where c.parent.id=:parentId and (c.createdAt>:cursorAt or (c.createdAt=:cursorAt and c.id>:cursorId)) order by c.createdAt asc,c.id asc")
    List<PostComment> findReplies(
            @Param("parentId") Long parentId,
            @Param("cursorAt") Instant cursorAt,
            @Param("cursorId") Long cursorId,
            Pageable pageable);

    // Tamanho do fio (#606): respostas são irmãs na raiz, então o
    // replyCount de qualquer comentário é o nº de respostas do fio
    // dele (raiz conta o fio inteiro; resposta, zero).
    @Query("select c.rootId,count(c) from PostComment c where c.rootId in :ids and c.id <> c.rootId group by c.rootId")
    List<Object[]> countReplies(@Param("ids") Collection<Long> ids);

    Optional<PostComment> findByIdAndPostId(Long id, Long postId);

    long countByAuthorIdAndCreatedAtAfter(Long authorId, Instant since);
    // Primeiras respostas de todas as raízes da página numa query só: a window
    // function corta por pai no banco (Postgres e H2 suportam row_number), sem
    // trazer todas as respostas para cortar em memória nem 1 query por raiz.
    @Query(
            value =
                    "select id from (select c.id as id,row_number() over (partition by c.parent_id order by c.created_at asc,c.id asc) as rn from post_comments c where c.parent_id in (:parentIds)) ranked where rn<=:perParent",
            nativeQuery = true)
    List<Number> findFirstReplyIds(@Param("parentIds") Collection<Long> parentIds, @Param("perParent") int perParent);
    // Entidades por ids já com autor/pai, na ordem de agrupamento por raiz.
    @Query(
            "select c from PostComment c join fetch c.author left join fetch c.parent where c.id in :ids order by c.parent.id asc,c.createdAt asc,c.id asc")
    List<PostComment> findAllByIdsWithAuthor(@Param("ids") Collection<Long> ids);
    // Relevância: reações decaindo com a idade (score por hora, +2h de suavização).
    // Só id+score: as entidades vêm depois em lote com autor (findAllByIdsWithAuthor),
    // senão o autor lazy viraria 1 query por raiz e o score do cursor outra query.
    @Query(
            value =
                    "select c.id,cast(c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5) as double precision) as score from post_comments c where c.post_id=:postId and c.parent_id is null and ((c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5)) < :cursorScore or ((c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5)) = :cursorScore and c.id > :cursorId)) order by score desc, c.id asc",
            nativeQuery = true)
    List<Object[]> findRootIdsByRelevance(
            @Param("postId") Long postId,
            @Param("cursorScore") Double cursorScore,
            @Param("cursorId") Long cursorId,
            Pageable pageable);

    @Modifying(clearAutomatically = true)
    @Query(
            "update PostComment c set c.reactionCount=c.reactionCount+:delta where c.id=:id and c.reactionCount+:delta>=0")
    int addReactionCount(@Param("id") Long id, @Param("delta") int delta);
    // Serializa reagir/desreagir no mesmo comentario (ver PostRepository).
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from PostComment c where c.id=:id and c.post.id=:postId")
    Optional<PostComment> findByIdAndPostIdForUpdate(@Param("id") Long id, @Param("postId") Long postId);
}
