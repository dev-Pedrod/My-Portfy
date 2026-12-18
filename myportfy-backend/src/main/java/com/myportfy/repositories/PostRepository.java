package com.myportfy.repositories;

import com.myportfy.domain.Post;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findByTitleContainingIgnoreCase(String title);
    List<Post> findByContentContainingIgnoreCase(String content);

    @Query("SELECT obj FROM _post obj WHERE obj.author.id = ?1")
    List<Post> findByAuthor(Long authorId);

    // N+1 query problem
    @Query("SELECT obj FROM _post obj JOIN FETCH obj.categories WHERE obj IN :posts")
    List<Post> findAllPosts(List<Post> posts);

    /**
     * Listagem do feed com filtros combináveis e opcionais: busca textual
     * (título, conteúdo ou descrição, sem diferenciar maiúsculas; o termo
     * já vem em minúsculas e com curingas LIKE escapados do serviço) e
     * categoria por id e/ou por nome exato (sem diferenciar maiúsculas).
     * Parâmetro nulo = filtro desligado.
     */
    @Query(value = """
            SELECT DISTINCT obj FROM _post obj LEFT JOIN obj.categories category
            WHERE (:search IS NULL
                   OR LOWER(obj.title) LIKE CONCAT('%', :search, '%') ESCAPE '\\'
                   OR LOWER(obj.content) LIKE CONCAT('%', :search, '%') ESCAPE '\\'
                   OR LOWER(obj.description) LIKE CONCAT('%', :search, '%') ESCAPE '\\')
              AND (:categoryId IS NULL OR category.id = :categoryId)
              AND (:categoryName IS NULL OR LOWER(category.name) = :categoryName)
            """,
            countQuery = """
            SELECT COUNT(DISTINCT obj) FROM _post obj LEFT JOIN obj.categories category
            WHERE (:search IS NULL
                   OR LOWER(obj.title) LIKE CONCAT('%', :search, '%') ESCAPE '\\'
                   OR LOWER(obj.content) LIKE CONCAT('%', :search, '%') ESCAPE '\\'
                   OR LOWER(obj.description) LIKE CONCAT('%', :search, '%') ESCAPE '\\')
              AND (:categoryId IS NULL OR category.id = :categoryId)
              AND (:categoryName IS NULL OR LOWER(category.name) = :categoryName)
            """)
    Page<Post> findAllFiltered(@Param("search") String search,
                               @Param("categoryId") Long categoryId,
                               @Param("categoryName") String categoryName,
                               Pageable pageable);
}
