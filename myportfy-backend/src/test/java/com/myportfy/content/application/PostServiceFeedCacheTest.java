package com.myportfy.content.application;

import com.myportfy.content.api.CachedFeedPage;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.application.UserService;
import com.myportfy.identity.domain.User;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Página base do feed é cacheada uma vez e reaproveitada por anônimo e
 * logado; reactedByMe é mesclado por cima sem contaminar o cache.
 */
class PostServiceFeedCacheTest {

    private PostRepository postRepository;
    private PostReactionRepository reactionRepository;
    private CurrentUserProvider currentUser;
    private PostService service;

    @BeforeEach
    void setUp() {
        postRepository = mock(PostRepository.class);
        reactionRepository = mock(PostReactionRepository.class);
        currentUser = mock(CurrentUserProvider.class);

        Post post = new Post();
        post.setId(7L);
        post.setTitle("Post");
        post.setContent("Conteudo");
        post.setReactionCount(1);
        User author = new User();
        author.setId(9L);
        author.setUsername("autor");
        post.setAuthor(author);
        Pageable pageable = PageRequest.of(0, 20);
        when(postRepository.findAll(any(Specification.class), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(post), pageable, 1));
        when(postRepository.findAllPosts(anyList())).thenReturn(List.of(post));

        // Cache em memória com a mesma semântica do distribuído:
        // primeira leitura carrega e guarda, seguintes reusam o objeto.
        AtomicReference<CachedFeedPage> stored = new AtomicReference<>();
        DistributedCache cache = mock(DistributedCache.class);
        when(cache.getOrLoad(anyString(), any(Duration.class), eq(CachedFeedPage.class), any()))
                .thenAnswer(invocation -> {
                    if (stored.get() == null) {
                        Supplier<CachedFeedPage> loader = invocation.getArgument(3);
                        stored.set(loader.get());
                    }
                    return stored.get();
                });

        UserService userService = mock(UserService.class);
        UserGetDto authorDto = new UserGetDto();
        authorDto.setId(9L);
        authorDto.setUsername("autor");
        when(userService.authorProjections(anyCollection()))
                .thenReturn(java.util.Map.of(9L, authorDto));
        service = new PostService(postRepository, reactionRepository,
                userService, mock(CategoryService.class),
                mock(ImageStorageService.class), currentUser, cache);
    }

    @Test
    void logadoReaproveitaPaginaBaseSemVazarReacao() {
        Pageable pageable = PageRequest.of(0, 20);
        // Usuário 1 reagiu; ele é quem aquece o cache (miss).
        when(currentUser.id()).thenReturn(1L);
        when(reactionRepository.findMyReactions(eq(1L), anyCollection()))
                .thenReturn(List.<Object[]>of(new Object[]{7L, ReactionType.LIKE}));
        PostGetDto mine = service.findAll(pageable).getContent().get(0);
        assertTrue(mine.isReactedByMe());
        assertEquals("LIKE", mine.getMyReactionType());

        // Anônimo lê do cache: sem reação herdada e sem nova query de listagem.
        when(currentUser.id()).thenReturn(null);
        PostGetDto anonymous = service.findAll(pageable).getContent().get(0);
        assertFalse(anonymous.isReactedByMe());
        assertNull(anonymous.getMyReactionType());

        // Outro logado, sem reação, também não herda.
        when(currentUser.id()).thenReturn(2L);
        when(reactionRepository.findMyReactions(eq(2L), anyCollection()))
                .thenReturn(List.of());
        PostGetDto other = service.findAll(pageable).getContent().get(0);
        assertFalse(other.isReactedByMe());

        // Listagem foi ao banco uma única vez (cache); o merge é 1 query
        // indexada por leitura logada e nenhuma para anônimo.
        verify(postRepository, times(1)).findAll(any(Specification.class), eq(pageable));
        verify(reactionRepository, times(2)).findMyReactions(anyLong(), anyCollection());
    }
}
