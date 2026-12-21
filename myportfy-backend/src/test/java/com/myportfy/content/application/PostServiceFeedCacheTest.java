package com.myportfy.content.application;

import com.myportfy.content.api.CachedFeedPage;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.application.UserService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Pagina base do feed e cacheada uma vez, sem dado pessoal, e
 * reaproveitada por anonimo e logado. Quem aquece o cache ja recebe
 * reactedByMe da projecao (LEFT JOIN); em cache quente, o merge e
 * 1 query indexada e nunca contamina a pagina base.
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
        com.myportfy.identity.api.UserGetDto author =
                new com.myportfy.identity.api.UserGetDto();
        author.setId(9L);
        author.setUsername("autor");
        author.setFollowedByMe(true);
        projected.setAuthor(author);
        when(feedQuery.feed(eq(1L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(projected));

        // Cache em memoria com a mesma semantica do distribuido.
        AtomicReference<CachedFeedPage> stored = new AtomicReference<>();
        DistributedCache cache = mock(DistributedCache.class);
        when(cache.get(anyString(), eq(CachedFeedPage.class)))
                .thenAnswer(invocation -> Optional.ofNullable(stored.get()));
        doAnswer(invocation -> {
            stored.set(invocation.getArgument(1));
            return null;
        }).when(cache).put(anyString(), any(), any(Duration.class));

        service = new PostService(mock(PostRepository.class), reactionRepository,
                mock(UserService.class), mock(CategoryService.class),
                mock(ImageStorageService.class), mock(com.myportfy.media.application.ImageCleanupService.class), currentUser, cache, feedQuery,
                mock(com.myportfy.identity.application.MentionResolver.class),
                mock(org.springframework.context.ApplicationEventPublisher.class), new com.myportfy.shared.application.ContentQuotaProperties(50,10,262144));
    }

    @Test
    void logadoReaproveitaPaginaBaseSemVazarReacao() {
        // Usuario 1 reagiu; ele aquece o cache (miss) e ja ve a reacao
        // vinda da projecao, sem query extra de merge.
        when(currentUser.id()).thenReturn(1L);
        PostGetDto mine = service.feed(null, 20, null, null, null).content().get(0);
        assertTrue(mine.isReactedByMe());
        assertEquals("LIKE", mine.getMyReactionType());
        assertTrue(mine.getAuthor().isFollowedByMe());
        verify(feedQuery, never()).myState(anyLong(), anyList(), anyList());

        // Anonimo le do cache: sem reacao herdada e sem nova projecao.
        when(currentUser.id()).thenReturn(null);
        PostGetDto anonymous = service.feed(null, 20, null, null, null).content().get(0);
        assertFalse(anonymous.isReactedByMe());
        assertNull(anonymous.getMyReactionType());
        assertFalse(anonymous.getAuthor().isFollowedByMe());

        // Outro logado, sem reacao, tambem nao herda; merge e 1 query.
        when(currentUser.id()).thenReturn(2L);
        when(feedQuery.myState(eq(2L), anyList(), anyList()))
                .thenReturn(List.of());
        PostGetDto other = service.feed(null, 20, null, null, null).content().get(0);
        assertFalse(other.isReactedByMe());
        assertFalse(other.getAuthor().isFollowedByMe());

        // Projecao foi ao banco uma unica vez (cache frio); merge de
        // reacao + follow em 1 query.
        verify(feedQuery, times(1))
                .feed(anyLong(), any(), anyLong(), anyInt(), any(), any(), any(), anyBoolean());
        verify(feedQuery, times(1)).myState(anyLong(), anyList(), anyList());
    }
}
