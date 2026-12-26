package com.myportfy.search.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.search.api.response.SearchPage;
import com.myportfy.search.api.response.SearchResponse;
import com.myportfy.search.infrastructure.SearchRepository;
import org.junit.jupiter.api.Test;

class SearchServiceTest {

    private final SearchRepository repository = mock(SearchRepository.class);
    private final CurrentUserProvider currentUser = mock(CurrentUserProvider.class);
    private final SearchService service = new SearchService(repository, currentUser);

    // #839: termo de 1–2 caracteres retorna vazio sem executar query
    // nenhuma — com 2 caracteres o trigram casa quase tudo e a busca
    // curta é a que mais varre o banco.
    @Test
    void termoComMenosDeTresCaracteresNaoTocaORepositorio() {
        for (String term : new String[] {"", "r", "re", "  re  "}) {
            SearchResponse response = service.search(term, SearchService.Type.ALL, 0, 10);

            assertThat(response.users().content()).isEmpty();
            assertThat(response.posts().content()).isEmpty();
            assertThat(response.portfolios().content()).isEmpty();
        }

        verify(repository, never()).searchUsers(anyString(), anyInt(), anyInt(), anyLong());
        verify(repository, never()).searchPosts(anyString(), anyInt(), anyInt(), anyLong());
        verify(repository, never()).searchPortfolios(anyString(), anyInt(), anyInt(), anyLong());
    }

    // #839: a partir de 3 caracteres a busca segue o caminho normal.
    @Test
    void termoComTresCaracteresBuscaNormalmente() {
        when(currentUser.id()).thenReturn(7L);
        when(repository.searchUsers(anyString(), anyInt(), anyInt(), anyLong())).thenReturn(SearchPage.empty(0, 10));
        when(repository.searchPosts(anyString(), anyInt(), anyInt(), anyLong())).thenReturn(SearchPage.empty(0, 10));
        when(repository.searchPortfolios(anyString(), anyInt(), anyInt(), anyLong()))
                .thenReturn(SearchPage.empty(0, 10));

        service.search("rea", SearchService.Type.ALL, 0, 10);

        verify(repository).searchUsers("rea", 0, 10, 7L);
        verify(repository).searchPosts("rea", 0, 10, 7L);
        verify(repository).searchPortfolios("rea", 0, 10, 7L);
    }

    @Test
    void termoNuloRetornaVazioSemTocarORepositorio() {
        SearchResponse response = service.search(null, SearchService.Type.ALL, 0, 10);

        assertThat(response.query()).isEmpty();
        verify(repository, never()).searchUsers(any(), anyInt(), anyInt(), anyLong());
    }
}
