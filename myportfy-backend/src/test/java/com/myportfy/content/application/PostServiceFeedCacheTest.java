package com.myportfy.content.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.CachedFeedPage;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Pagina base do feed e cacheada uma vez, sem dado pessoal, e so o
 * anonimo a reaproveita: o feed logado filtra silenciados/bloqueados
 * na projecao (#264), entao pagina compartilhada vazaria conteudo
 * escondido. Logado sempre projeta (1 query, reactedByMe em LEFT
 * JOIN) e nunca contamina a pagina base do anonimo.
 */
class PostServiceFeedCacheTest {

    private FeedQueryRepository feedQuery;
    private PostReactionRepository reactionRepository;
    private CurrentUserProvider currentUser;
    private PostService service;

    @BeforeEach
    void setUp() {
        feedQuery = mock(FeedQueryRepository.class);
        reactionRepository = mock(PostReactionRepository.class);
        currentUser = mock(CurrentUserProvider.class);

        // Projecao do usuario 1 (reagiu LIKE): e ele quem aquece o cache.
        PostGetDto projected = new PostGetDto();
        projected.setId(7L);
        projected.setTitle("Post");
        projected.setContent("Conteudo");
        projected.setCreatedAt(LocalDateTime.of(2026, 12, 20, 10, 0));
        projected.setReactionCount(1);
        projected.setReactedByMe(true);
        projected.setMyReactionType("LIKE");
        com.myportfy.account.api.response.UserResponse author = new com.myportfy.account.api.response.UserResponse();
        author.setId(9L);
        author.setUsername("autor");
        author.setFollowedByMe(true);
        projected.setAuthor(author);
        when(feedQuery.feed(eq(1L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(projected));
        PostGetDto anonymousProjected = new PostGetDto();
        anonymousProjected.setId(7L);
        anonymousProjected.setTitle("Post");
        anonymousProjected.setContent("Conteudo");
        anonymousProjected.setCreatedAt(LocalDateTime.of(2026, 12, 20, 10, 0));
        anonymousProjected.setReactionCount(1);
        com.myportfy.account.api.response.UserResponse anonymousAuthor =
                new com.myportfy.account.api.response.UserResponse();
        anonymousAuthor.setId(9L);
        anonymousAuthor.setUsername("autor");
        anonymousProjected.setAuthor(anonymousAuthor);
        when(feedQuery.feed(eq(-1L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(anonymousProjected));
        PostGetDto otherProjected = new PostGetDto();
        otherProjected.setId(7L);
        otherProjected.setTitle("Post");
        otherProjected.setContent("Conteudo");
        otherProjected.setCreatedAt(LocalDateTime.of(2026, 12, 20, 10, 0));
        otherProjected.setReactionCount(1);
        com.myportfy.account.api.response.UserResponse otherAuthor =
                new com.myportfy.account.api.response.UserResponse();
        otherAuthor.setId(9L);
        otherAuthor.setUsername("autor");
        otherProjected.setAuthor(otherAuthor);
        when(feedQuery.feed(eq(2L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(otherProjected));

        // Cache em memoria com a mesma semantica do distribuido.
        AtomicReference<CachedFeedPage> stored = new AtomicReference<>();
        DistributedCache cache = mock(DistributedCache.class);
        when(cache.get(anyString(), eq(CachedFeedPage.class)))
                .thenAnswer(invocation -> Optional.ofNullable(stored.get()));
        doAnswer(invocation -> {
                    stored.set(invocation.getArgument(1));
                    return null;
                })
                .when(cache)
                .put(anyString(), any(), any(Duration.class));

        service = new PostService(
                mock(PostRepository.class),
                reactionRepository,
                mock(UserService.class),
                mock(CategoryService.class),
                mock(ImageStorageService.class),
                mock(com.myportfy.media.application.ImageCleanupService.class),
                currentUser,
                cache,
                feedQuery,
                mock(com.myportfy.account.application.MentionResolver.class),
                mock(org.springframework.context.ApplicationEventPublisher.class),
                new com.myportfy.platform.infrastructure.config.ContentQuotaProperties(50, 10, 262144),
                mock(com.myportfy.social.application.UserActivityService.class));
    }

    @Test
    void logadoProjetaSemUsarCacheCompartilhado() {
        // Usuario 1 reagiu e ve a reacao vinda da projecao.
        when(currentUser.id()).thenReturn(1L);
        PostGetDto mine = service.feed(null, 20, null, null, null).content().get(0);
        assertTrue(mine.isReactedByMe());
        assertEquals("LIKE", mine.getMyReactionType());
        assertTrue(mine.getAuthor().isFollowedByMe());

        // Anonimo aquece e depois le do cache, sem dado pessoal.
        when(currentUser.id()).thenReturn(null);
        PostGetDto anonymous =
                service.feed(null, 20, null, null, null).content().get(0);
        assertFalse(anonymous.isReactedByMe());
        assertNull(anonymous.getMyReactionType());
        assertFalse(anonymous.getAuthor().isFollowedByMe());
        service.feed(null, 20, null, null, null);

        // Outro logado projeta de novo (filtro de silencio/bloqueio e
        // pessoal) e nao herda reacao de ninguem.
        when(currentUser.id()).thenReturn(2L);
        PostGetDto other = service.feed(null, 20, null, null, null).content().get(0);
        assertFalse(other.isReactedByMe());
        assertFalse(other.getAuthor().isFollowedByMe());

        // 1 projecao por logado + 1 do anonimo em cache frio; a
        // segunda leitura anonima veio do cache.
        verify(feedQuery, times(3)).feed(anyLong(), any(), anyLong(), anyInt(), any(), any(), any(), anyBoolean());
    }
}
