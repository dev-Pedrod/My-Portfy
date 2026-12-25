package com.myportfy.content.infrastructure;

import com.myportfy.content.domain.Post;
import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface PostRepository extends JpaRepository<Post, Long>, JpaSpecificationExecutor<Post> {

    @Query("SELECT obj FROM _post obj WHERE obj.author.id = ?1")
    List<Post> findByAuthor(Long authorId);

    /** Resolução do identificador público opaco (#474) para o id interno. */
    java.util.Optional<Post> findByPublicId(java.util.UUID publicId);

    /** Meus posts recentes com busca e teto no banco, em projeção enxuta (#618). */
    @Query("SELECT new com.myportfy.content.api.response.MinePostResponse("
            + "obj.publicId, obj.title, obj.content, obj.ImageURL, obj.reactionCount, obj.commentCount)"
            + " FROM _post obj WHERE obj.author.id = :authorId"
            + " AND (:pattern = ''"
            + " OR lower(obj.title) LIKE :pattern ESCAPE '\\'"
            + " OR lower(obj.content) LIKE :pattern ESCAPE '\\')"
            + " ORDER BY obj.createdAt DESC NULLS LAST, obj.id DESC")
    List<com.myportfy.content.api.response.MinePostResponse> findMine(
            @org.springframework.data.repository.query.Param("authorId") Long authorId,
            @org.springframework.data.repository.query.Param("pattern") String pattern,
            org.springframework.data.domain.Pageable pageable);

    long countByAuthorIdAndCreatedAtAfter(Long authorId, java.time.LocalDateTime since);

    // Inicializa as categorias da página em 1 query. LEFT: post sem
    // categoria também volta e a coleção fica inicializada (com JOIN
    // interno ela seguia lazy e o mapper fazia 1 select por post).
    @Query("SELECT obj FROM _post obj LEFT JOIN FETCH obj.categories WHERE obj IN :posts")
    List<Post> findAllPosts(List<Post> posts);

    @Modifying(clearAutomatically = true)
    @Query(
            "update _post p set p.reactionCount = p.reactionCount + :delta where p.id = :id and p.reactionCount + :delta >= 0")
    int addReactionCount(@Param("id") Long id, @Param("delta") int delta);

    @Modifying(clearAutomatically = true)
    @Query(
            "update _post p set p.commentCount = p.commentCount + :delta where p.id = :id and p.commentCount + :delta >= 0")
    int addCommentCount(@Param("id") Long id, @Param("delta") int delta);

    /** Salvamentos (#621): contador público do post, par do favorite_count da V48. */
    @Modifying(clearAutomatically = true)
    @Query(
            "update _post p set p.favoriteCount = p.favoriteCount + :delta where p.id = :id and p.favoriteCount + :delta >= 0")
    int addFavoriteCount(@Param("id") Long id, @Param("delta") int delta);

    @Query("select p.reactionCount from _post p where p.id = :id")
    Integer reactionCount(@Param("id") Long id);

    // Serializa reagir/desreagir no mesmo post: sem isto, duas
    // requisicoes concorrentes do mesmo usuario passam no
    // check-then-insert e dobram reacao/contador.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from _post p where p.id = :id")
    java.util.Optional<Post> findByIdForUpdate(@Param("id") Long id);
}
