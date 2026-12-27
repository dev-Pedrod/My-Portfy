package com.myportfy.content.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Toda leitura do feed projeta direto do banco, com o estado pessoal
 * de quem le (1 query, reactedByMe em LEFT JOIN): o feed filtra
 * silenciados/bloqueados na projecao (#264), entao pagina
 * compartilhada vazaria conteudo escondido. A pagina base anonima em
 * cache saiu na #623, depois que a leitura virou autenticada (#598).
 */
class PostServiceFeedProjectionTest {

    private FeedQueryRepository feedQuery;
    private CurrentUserProvider currentUser;
    private LoadFeed service;

    @BeforeEach
    void setUp() {
        feedQuery = mock(FeedQueryRepository.class);
        currentUser = mock(CurrentUserProvider.class);

        // Projecao do usuario 1 (reagiu LIKE e segue o autor).
        PostResponse projected = projectedPost();
        projected.setReactedByMe(true);
        projected.setMyReaction("\u2764\uFE0F");
        projected.getAuthor().setFollowedByMe(true);
        when(feedQuery.feed(eq(1L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(projected));
        // Projecao anonima (me = -1): sem estado pessoal.
        when(feedQuery.feed(eq(-1L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(projectedPost()));
        // Projecao de outro logado: tambem sem a reacao do usuario 1.
        when(feedQuery.feed(eq(2L), any(), anyLong(), anyInt(), isNull(), isNull(), isNull(), eq(false)))
                .thenReturn(List.of(projectedPost()));

        var commentQueries = mock(com.myportfy.engagement.application.CommentQueries.class);
        when(commentQueries.topComments(anyList())).thenReturn(java.util.Map.of());
        service = new LoadFeed(currentUser, feedQuery, commentQueries);
    }

    private static PostResponse projectedPost() {
        PostResponse post = new PostResponse();
        post.setId(7L);
        post.setTitle("Post");
        post.setContent("Conteudo");
        post.setCreatedAt(LocalDateTime.of(2026, 12, 20, 10, 0));
        post.setReactionCount(1);
        AuthorResponse author = new AuthorResponse();
        author.setId(9L);
        author.setUsername("autor");
        post.setAuthor(author);
        return post;
    }

    @Test
    void cadaLeitorProjetaAPropriaVisaoSemPaginaCompartilhada() {
        // Usuario 1 ve a propria reacao vinda da projecao.
        when(currentUser.id()).thenReturn(1L);
        PostResponse mine = service.feed(null, 20, null, null, null).content().get(0);
        assertTrue(mine.isReactedByMe());
        assertEquals("\u2764\uFE0F", mine.getMyReaction());
        assertTrue(Boolean.TRUE.equals(mine.getAuthor().getFollowedByMe()));

        // Anonimo projeta sem estado pessoal — e projeta de novo na
        // segunda leitura, porque nao ha pagina base compartilhada.
        when(currentUser.id()).thenReturn(null);
        PostResponse anonymous =
                service.feed(null, 20, null, null, null).content().get(0);
        assertFalse(anonymous.isReactedByMe());
        assertNull(anonymous.getMyReaction());
        assertFalse(Boolean.TRUE.equals(anonymous.getAuthor().getFollowedByMe()));
        service.feed(null, 20, null, null, null);

        // Outro logado projeta a propria visao e nao herda a reacao
        // de ninguem.
        when(currentUser.id()).thenReturn(2L);
        PostResponse other = service.feed(null, 20, null, null, null).content().get(0);
        assertFalse(other.isReactedByMe());
        assertFalse(Boolean.TRUE.equals(other.getAuthor().getFollowedByMe()));

        // 1 projecao por leitura: nada e reaproveitado entre leitores.
        verify(feedQuery, times(4)).feed(anyLong(), any(), anyLong(), anyInt(), any(), any(), any(), anyBoolean());
    }
}
