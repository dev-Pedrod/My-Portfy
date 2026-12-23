package com.myportfy.content.application;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.application.SearchUsers;
import com.myportfy.content.api.response.PostMapper;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Lista de posts -> DTOs sem N+1: categorias inicializadas em lote e
 * autores buscados numa projeção só, igual ao feed.
 */
@Component
class PostResponses {

    private final PostRepository postRepository;
    private final SearchUsers searchUsers;

    PostResponses(PostRepository postRepository, SearchUsers searchUsers) {
        this.postRepository = postRepository;
        this.searchUsers = searchUsers;
    }

    List<PostResponse> toResponses(List<Post> posts) {
        if (posts.isEmpty()) {
            return List.of();
        }
        postRepository.findAllPosts(posts);
        Map<Long, UserResponse> authors = searchUsers.authorProjections(posts.stream()
                .map(PostResponses::authorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
        return posts.stream()
                .map(post -> PostMapper.toResponse(post, authors.get(authorId(post))))
                .toList();
    }

    private static Long authorId(Post post) {
        return post.getAuthor() == null ? null : post.getAuthor().getId();
    }
}
