package com.myportfy.content.application;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.application.SearchUsers;
import com.myportfy.content.api.response.PostImageResponse;
import com.myportfy.content.api.response.PostMapper;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostImageRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageDelivery;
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
    private final PostImageRepository postImageRepository;
    private final SearchUsers searchUsers;

    PostResponses(PostRepository postRepository, PostImageRepository postImageRepository, SearchUsers searchUsers) {
        this.postRepository = postRepository;
        this.postImageRepository = postImageRepository;
        this.searchUsers = searchUsers;
    }

    List<PostResponse> toResponses(List<Post> posts) {
        if (posts.isEmpty()) {
            return List.of();
        }
        postRepository.findAllPosts(posts);
        Map<Long, AuthorResponse> authors = searchUsers.authorProjections(posts.stream()
                .map(PostResponses::authorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
        List<PostResponse> responses = posts.stream()
                .map(post -> PostMapper.toResponse(post, authors.get(authorId(post))))
                .toList();
        attachImages(posts, responses);
        return responses;
    }

    /**
     * Galerias da lista em 1 query em lote (#559), agrupadas por post.
     * As URLs saem derivadas para a superfície de lista (#1093), como
     * no feed: galeria e capa denormalizada na mesma medida.
     */
    private void attachImages(List<Post> posts, List<PostResponse> responses) {
        Map<Long, List<PostImageResponse>> byPost =
                postImageRepository
                        .findByPostIdInOrderByPostIdAscPositionAsc(
                                posts.stream().map(Post::getId).toList())
                        .stream()
                        .collect(Collectors.groupingBy(
                                image -> image.getPost().getId(),
                                Collectors.mapping(
                                        image -> derive(PostImageResponse.from(image)), Collectors.toList())));
        for (PostResponse response : responses) {
            response.setImages(byPost.getOrDefault(response.getId(), List.of()));
            response.setImageURL(ImageDelivery.derive(response.getImageURL(), ImageDelivery.Surface.FEED));
        }
    }

    private static PostImageResponse derive(PostImageResponse image) {
        return new PostImageResponse(
                image.publicId(),
                ImageDelivery.derive(image.url(), ImageDelivery.Surface.FEED),
                image.position(),
                image.focusX(),
                image.focusY(),
                image.scale(),
                image.detailCropX(),
                image.detailCropY(),
                image.detailCropWidth(),
                image.detailCropHeight());
    }

    private static Long authorId(Post post) {
        return post.getAuthor() == null ? null : post.getAuthor().getId();
    }
}
