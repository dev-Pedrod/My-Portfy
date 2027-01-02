package com.myportfy.content.api.response;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.api.response.UserMapper;
import com.myportfy.content.api.request.PostCreateRequest;
import com.myportfy.content.api.request.PostUpdateRequest;
import com.myportfy.content.domain.Post;
import java.util.stream.Collectors;

/** Conversão explícita Post ↔ DTO; ver {@link UserMapper}. */
public final class PostMapper {

    private PostMapper() {}

    public static PostResponse toResponse(Post post) {
        return toResponse(post, post == null ? null : UserMapper.toAuthorResponse(post.getAuthor()));
    }

    /** Autor já resolvido (projeção em lote das listagens, sem N+1). */
    public static PostResponse toResponse(Post post, AuthorResponse author) {
        if (post == null) {
            return null;
        }
        PostResponse dto = new PostResponse();
        dto.setId(post.getId());
        dto.setPublicId(post.getPublicId());
        dto.setCreatedAt(post.getCreatedAt());
        dto.setUpdatedAt(post.getUpdatedAt());
        dto.setTitle(post.getTitle());
        dto.setContent(post.getContent());
        dto.setImageURL(post.getImageURL());
        dto.setAuthor(author);
        dto.setReactionCount(post.getReactionCount());
        dto.setCommentCount(post.getCommentCount());
        // Caminho por entidade só monta resposta do próprio autor
        // (update e listagens dele): o override cru é dele.
        dto.setViewCountVisibilityOverride(post.getViewCountVisibilityOverride());
        if (post.getCategories() != null) {
            dto.setCategories(post.getCategories().stream()
                    // Sem o id da categoria: este caminho monta o
                    // detalhe e as respostas de escrita, que não
                    // têm o consumidor do id (o link da hashtag
                    // vive nos cartões das listas, #1196).
                    .map(category -> new PostCategoryResponse(null, category.getName()))
                    .collect(Collectors.toList()));
        }
        return dto;
    }

    public static Post toEntity(PostCreateRequest dto) {
        Post post = new Post();
        post.setTitle(dto.getTitle());
        post.setContent(dto.getContent());
        post.setViewCountVisibilityOverride(dto.getViewCountVisibilityOverride());
        return post;
    }

    public static Post toEntity(PostUpdateRequest dto) {
        Post post = new Post();
        post.setId(dto.getId());
        post.setTitle(dto.getTitle());
        post.setContent(dto.getContent());
        post.setVersion(dto.getVersion());
        post.setViewCountVisibilityOverride(dto.getViewCountVisibilityOverride());
        return post;
    }
}
