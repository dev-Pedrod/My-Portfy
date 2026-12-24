package com.myportfy.content.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Leitura pontual de post: detalhe, busca por id e minha reação. */
@Service
@Slf4j
public class PostService {

    private static final String POST_NOT_FOUND_MESSAGE = "Nenhuma postagem encontrada...";

    private final PostRepository postRepository;
    private final PostReactionRepository postReactionRepository;
    private final CurrentUserProvider currentUser;
    private final FeedQueryRepository feedQuery;

    public PostService(
            PostRepository postRepository,
            PostReactionRepository postReactionRepository,
            CurrentUserProvider currentUser,
            FeedQueryRepository feedQuery) {
        this.postRepository = postRepository;
        this.postReactionRepository = postReactionRepository;
        this.currentUser = currentUser;
        this.feedQuery = feedQuery;
    }

    public PostResponse detail(Long id) {
        long me = currentUser.id() == null ? -1L : currentUser.id();
        return feedQuery.detail(id, me).orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
    }

    /** Detalhe pelo identificador público opaco (#474): resolve para o id interno e lê a mesma projeção. */
    @Transactional(readOnly = true)
    public PostResponse detailByPublicId(java.util.UUID publicId) {
        Post post = postRepository
                .findByPublicId(publicId)
                .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
        return detail(post.getId());
    }

    /**
     * Resolve o identificador de publicação da rota (#569): o formato
     * público (UUID) resolve pelo {@code publicId}; o numérico segue
     * aceito como compatibilidade interna. Formato inválido ou
     * publicação inexistente é 404.
     */
    @Transactional(readOnly = true)
    public Long resolvePostId(String raw) {
        try {
            return postRepository
                    .findByPublicId(java.util.UUID.fromString(raw))
                    .map(Post::getId)
                    .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
        } catch (IllegalArgumentException notUuid) {
            try {
                return Long.parseLong(raw);
            } catch (NumberFormatException notNumber) {
                throw new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
            }
        }
    }

    @Transactional(readOnly = true)
    public Post findById(Long id) {
        log.info("Fetching post by id {}", id);
        Optional<Post> object = postRepository.findById(id);
        return object.orElseThrow(() -> {
            log.error("Post with id: {} not found", id);
            return new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
        });
    }

    @Transactional(readOnly = true)
    public boolean reactedByMe(Long postId) {
        return myReactionType(postId) != null;
    }

    /** Tipo da reação do usuário logado no post, ou null (detalhe/modal). */
    @Transactional(readOnly = true)
    public String myReactionType(Long postId) {
        if (currentUser.id() == null) return null;
        return postReactionRepository
                .findByPostIdAndUserId(postId, currentUser.id())
                .map(reaction -> reaction.getType().name())
                .orElse(null);
    }
}
