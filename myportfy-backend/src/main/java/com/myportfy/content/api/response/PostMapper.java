package com.myportfy.content.api.response;

import com.myportfy.account.api.response.UserMapper;
import com.myportfy.account.api.response.UserResponse;
import com.myportfy.content.api.request.PostCreateRequest;
import com.myportfy.content.api.request.PostUpdateRequest;
import com.myportfy.content.domain.Post;
import java.util.stream.Collectors;

/** Conversão explícita Post ↔ DTO; ver {@link UserMapper}. */
public final class PostMapper {

    private PostMapper() {}

    public static PostResponse toResponse(Post post) {
        return toResponse(post, post == null ? null : UserMapper.toResponse(post.getAuthor()));
    }

    /** Autor já resolvido (projeção em lote das listagens, sem N+1). */
    public static PostResponse toResponse(Post post, UserResponse author) {
        if (post == null) {
            return null;
        }
        PostResponse dto = new PostResponse();
        dto.setId(post.getId());
        dto.setPublicId(post.getPublicId());
        dto.setCreatedAt(post.getCreatedAt());
        dto.setUpdatedAt(post.getUpdatedAt());
        dto.setDisabledAt(post.getDisabledAt());
        dto.setTitle(post.getTitle());
        dto.setContent(post.getContent());
        dto.setImageURL(post.getImageURL());
        dto.setAuthor(author);
        dto.setReactionCount(post.getReactionCount());
        dto.setCommentCount(post.getCommentCount());
        if (post.getCategories() != null) {
            dto.setCategories(post.getCategories().stream()
                    .map(CategoryMapper::toResponse)
                    .collect(Collectors.toList()));
        }
        return dto;
    }

    public static Post toEntity(PostCreateRequest dto) {
        Post post = new Post();
        post.setTitle(dto.getTitle());
        post.setContent(dto.getContent());
        return post;
    }

    public static Post toEntity(PostUpdateRequest dto) {
        Post post = new Post();
        post.setId(dto.getId());
        post.setTitle(dto.getTitle());
        post.setContent(dto.getContent());
        return post;
    }
}
