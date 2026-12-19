package com.myportfy.content.api;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.api.UserMapper;

import com.myportfy.content.domain.Post;
import com.myportfy.content.api.PostCreateDto;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.api.PostUpdateDto;

import java.util.stream.Collectors;

/** Conversão explícita Post ↔ DTO; ver {@link UserMapper}. */
public final class PostMapper {

    private PostMapper() {
    }

    public static PostGetDto toDto(Post post) {
        return toDto(post, post == null ? null : UserMapper.toDto(post.getAuthor()));
    }

    /** Autor já resolvido (projeção em lote das listagens, sem N+1). */
    public static PostGetDto toDto(Post post, UserGetDto author) {
        if (post == null) {
            return null;
        }
        PostGetDto dto = new PostGetDto();
        dto.setId(post.getId());
        dto.setCreatedAt(post.getCreatedAt());
        dto.setUpdatedAt(post.getUpdatedAt());
        dto.setDisabledAt(post.getDisabledAt());
        dto.setTitle(post.getTitle());
        dto.setContent(post.getContent());
        dto.setDescription(post.getDescription());
        dto.setImageURL(post.getImageURL());
        dto.setAuthor(author);
        dto.setReactionCount(post.getReactionCount());
        dto.setCommentCount(post.getCommentCount());
        if (post.getCategories() != null) {
            dto.setCategories(post.getCategories().stream()
                    .map(CategoryMapper::toDto)
                    .collect(Collectors.toList()));
        }
        return dto;
    }

    public static Post toEntity(PostCreateDto dto) {
        Post post = new Post();
        post.setTitle(dto.getTitle());
        post.setContent(dto.getContent());
        post.setDescription(dto.getDescription());
        return post;
    }

    public static Post toEntity(PostUpdateDto dto) {
        Post post = new Post();
        post.setId(dto.getId());
        post.setTitle(dto.getTitle());
        post.setContent(dto.getContent());
        post.setDescription(dto.getDescription());
        return post;
    }
}
