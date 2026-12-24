package com.myportfy.content.infrastructure;

import com.myportfy.content.domain.PostImage;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PostImageRepository extends JpaRepository<PostImage, Long> {

    /** Galeria do post na ordem de exibição (posição 0 = capa). */
    List<PostImage> findByPostIdOrderByPositionAsc(Long postId);

    /** Imagem endereçada pelo identificador público, dentro do post. */
    Optional<PostImage> findByPostIdAndPublicId(Long postId, UUID publicId);

    /** Contagem atual da galeria (teto de 5 imposto na transação de upload). */
    long countByPostId(Long postId);

    /** Lote das galerias de uma página de posts, agrupável em memória. */
    List<PostImage> findByPostIdInOrderByPostIdAscPositionAsc(Collection<Long> postIds);

    void deleteByPostId(Long postId);
}
