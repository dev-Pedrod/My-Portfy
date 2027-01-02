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
import com.myportfy.search.api.request.SearchFilters;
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
            SearchResponse response = service.search(term, SearchService.Type.ALL, 0, 10, SearchFilters.defaults());

            assertThat(response.users().content()).isEmpty();
            assertThat(response.posts().content()).isEmpty();
            assertThat(response.portfolios().content()).isEmpty();
        }

        verify(repository, never()).searchUsers(anyString(), anyInt(), anyInt(), anyLong(), any());
        verify(repository, never()).searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any());
        verify(repository, never()).searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any());
    }

    // #839: a partir de 3 caracteres a busca segue o caminho normal.
    @Test
    void termoComTresCaracteresBuscaNormalmente() {
        when(currentUser.id()).thenReturn(7L);
        when(repository.searchUsers(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        when(repository.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        when(repository.searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));

        service.search("rea", SearchService.Type.ALL, 0, 10, SearchFilters.defaults());

        verify(repository).searchUsers("rea", 0, 10, 7L, SearchFilters.defaults());
        verify(repository).searchPosts("rea", 0, 10, 7L, SearchFilters.defaults());
        verify(repository).searchPortfolios("rea", 0, 10, 7L, SearchFilters.defaults());
    }

    // #1144: os filtros chegam intactos ao repositório — quem
    // aplica é a consulta de cada seção, o serviço não filtra nada
    // em memória.
    @Test
    void filtrosSaoRepassadosAoRepositorio() {
        when(currentUser.id()).thenReturn(7L);
        when(repository.searchUsers(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        when(repository.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        when(repository.searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        SearchFilters filters = new SearchFilters(SearchFilters.Sort.OLDEST, 42L, true, true, true);

        service.search("react", SearchService.Type.ALL, 0, 10, filters);

        verify(repository).searchUsers("react", 0, 10, 7L, filters);
        verify(repository).searchPosts("react", 0, 10, 7L, filters);
        verify(repository).searchPortfolios("react", 0, 10, 7L, filters);
    }

    // #1144: filtro nulo (chamador antigo) equivale aos padrões.
    @Test
    void filtrosNulosViramPadrao() {
        when(currentUser.id()).thenReturn(7L);
        when(repository.searchUsers(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        when(repository.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        when(repository.searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));

        service.search("react", SearchService.Type.ALL, 0, 10, null);

        verify(repository).searchUsers("react", 0, 10, 7L, SearchFilters.defaults());
    }

    // #1196: sem termo, o filtro de categoria sozinho lista as
    // postagens da categoria (chegada do clique na hashtag);
    // usuários e portfólios continuam exigindo o termo mínimo.
    @Test
    void semTermoComCategoriaBuscaSoPostagens() {
        when(currentUser.id()).thenReturn(7L);
        when(repository.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        SearchFilters filters = new SearchFilters(SearchFilters.Sort.RELEVANCE, 42L, false, false, false);

        for (String term : new String[] {"", "ab"}) {
            SearchResponse response = service.search(term, SearchService.Type.ALL, 0, 10, filters);

            assertThat(response.users().content()).isEmpty();
            assertThat(response.portfolios().content()).isEmpty();
            verify(repository).searchPosts(term, 0, 10, 7L, filters);
        }
        verify(repository, never()).searchUsers(anyString(), anyInt(), anyInt(), anyLong(), any());
        verify(repository, never()).searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any());
    }

    // #1229: a régua sem termo generalizou — qualquer filtro ativo
    // sustenta a listagem da sua seção (a foto destrava postagens);
    // sem filtro nenhum (só a ordenação), nada é listado.
    @Test
    void semTermoComFotoBuscaPostagensSemTermo() {
        when(currentUser.id()).thenReturn(7L);
        when(repository.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenReturn(SearchPage.empty(0));
        SearchFilters filters = new SearchFilters(SearchFilters.Sort.RELEVANCE, null, true, false, false);

        SearchResponse response = service.search("", SearchService.Type.POSTS, 0, 10, filters);

        assertThat(response.posts().content()).isEmpty();
        verify(repository).searchPosts("", 0, 10, 7L, filters);
    }

    @Test
    void semTermoSemFiltroNaoTocaORepositorio() {
        SearchResponse response = service.search("", SearchService.Type.POSTS, 0, 10, SearchFilters.defaults());

        assertThat(response.posts().content()).isEmpty();
        verify(repository, never()).searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any());
    }

    @Test
    void termoNuloRetornaVazioSemTocarORepositorio() {
        SearchResponse response = service.search(null, SearchService.Type.ALL, 0, 10, SearchFilters.defaults());

        assertThat(response.users().content()).isEmpty();
        verify(repository, never()).searchUsers(any(), anyInt(), anyInt(), anyLong(), any());
    }
}
