package com.myportfy.content.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.content.infrastructure.PostViewRepository;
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
    private final PostViewRepository views;

    public PostService(
            PostRepository postRepository,
            PostReactionRepository postReactionRepository,
            CurrentUserProvider currentUser,
            FeedQueryRepository feedQuery,
            PostViewRepository views) {
        this.postRepository = postRepository;
        this.postReactionRepository = postReactionRepository;
        this.currentUser = currentUser;
        this.feedQuery = feedQuery;
        this.views = views;
    }

    /**
     * Retorno ao detalhe (#621): abertura do post por quem já o viu
     * conta na escada, na própria transação curta — separada da
     * leitura (somente leitura) do detalhe. Anônimo não conta.
     */
    @Transactional
    public void registerReturn(Long postId) {
        Long me = currentUser.id();
        if (me == null || postId == null) return;
        views.registerReturn(me, postId, java.time.Instant.now());
    }

    /** Detalhe pelo identificador público opaco (#474): resolve para o id interno e lê a mesma projeção. */
    @Transactional(readOnly = true)
    public PostResponse detailByPublicId(java.util.UUID publicId) {
        Post post = postRepository
                .findByPublicId(publicId)
                .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
        long me = currentUser.id() == null ? -1L : currentUser.id();
        PostResponse detail = feedQuery
                .detail(post.getId(), me)
                .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
        // A version do locking otimista (#665) só interessa a quem
        // edita: sai no detalhe somente para o autor, lida da
        // entidade já carregada (sem query a mais). Feed, salvos e
        // perfil não a populam — a projeção nem a seleciona.
        if (post.getAuthor() != null
                && post.getAuthor().getId() != null
                && post.getAuthor().getId() == me) {
            detail.setVersion(post.getVersion());
        }
        return detail;
    }

    /**
     * Resolve o identificador de publicação da rota: só o {@code publicId}
     * (UUID) é aceito (#592) — id sequencial ou formato inválido é 404,
     * igual a publicação inexistente.
     */
    @Transactional(readOnly = true)
    public Long resolvePostId(String raw) {
        try {
            return postRepository
                    .findByPublicId(java.util.UUID.fromString(raw))
                    .map(Post::getId)
                    .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
        } catch (IllegalArgumentException notUuid) {
            throw new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE);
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
