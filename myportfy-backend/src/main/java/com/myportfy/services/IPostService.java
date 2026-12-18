package com.myportfy.services;

import com.myportfy.domain.Post;
import com.myportfy.dto.post.PostGetDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.awt.image.BufferedImage;
import java.net.URI;
import java.util.List;

public interface IPostService extends IGenericService<Post, PostGetDto> {
    /**
     * Listagem paginada do feed com filtros opcionais combináveis:
     * busca textual e categoria (por id e/ou nome). Nulo/vazio desliga
     * o filtro correspondente.
     */
    Page<PostGetDto> findAll(Pageable pageable, String search, Long categoryId, String categoryName);
    List<Post> findByTitle(String title);
    List<Post> findByAuthor(Long idAuthor);
    List<Post> findByContent(String content);
    /** Envia a imagem do post e retorna a URL pública salva. */
    URI uploadImage(BufferedImage image, Post post, String fileName, Long userLoggedInId);
    void deleteImage(Post post, Long userLoggedInId);
}
