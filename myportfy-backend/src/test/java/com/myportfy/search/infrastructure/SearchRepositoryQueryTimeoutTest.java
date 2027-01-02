package com.myportfy.search.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.search.api.request.SearchFilters;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
import jakarta.persistence.TypedQuery;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

/**
 * #1002: toda consulta criada pelo SearchRepository nasce com o
 * hint jakarta.persistence.query.timeout de 8000 ms. No incidente
 * de 2026-12-28, consultas da busca sem teto próprio seguraram
 * conexões do pool por 30s+ até o statement_timeout do servidor,
 * o health check entrou em timeout e a instância reiniciou.
 */
class SearchRepositoryQueryTimeoutTest {

    private static final String TIMEOUT_HINT = "jakarta.persistence.query.timeout";

    private final EntityManager em = mock(EntityManager.class);
    // A projeção dos posts é da API pública do content (#1141):
    // aqui um dublê vazio basta, o que se prova é o hint das
    // consultas que nascem neste repositório.
    private final SearchRepository repository = new SearchRepository((ids, viewerId) -> List.of());

    SearchRepositoryQueryTimeoutTest() {
        ReflectionTestUtils.setField(repository, "em", em);
    }

    @Test
    void tetoDaBuscaValeOitoSegundos() {
        assertThat(SearchRepository.QUERY_TIMEOUT_MS).isEqualTo(8000);
    }

    @Test
    void buscaDeUsuariosAplicaHintDeTimeout() {
        Query query = pagedQuery();
        when(em.createNativeQuery(anyString(), eq(Tuple.class))).thenReturn(query);
        when(query.getResultList()).thenReturn(List.of());

        repository.searchUsers("maria", 0, 10, 7L, SearchFilters.defaults());

        verify(query).setHint(TIMEOUT_HINT, SearchRepository.QUERY_TIMEOUT_MS);
    }

    // Desde a #1141 a busca de postagens só escolhe os ids na
    // JPQL própria (a renderização é a projeção compartilhada do
    // feed, pela API pública do content, por ids já escolhidos):
    // a consulta que nasce aqui é a dos ids, e é ela que carrega
    // o teto. A antiga consulta de categorias saiu junto da
    // projeção paralela antiga.
    @Test
    void buscaDePostagensAplicaHintDeTimeout() {
        @SuppressWarnings("unchecked")
        TypedQuery<Tuple> postsQuery = pagedTypedQuery();
        when(em.createQuery(anyString(), eq(Tuple.class))).thenReturn(postsQuery);
        Tuple row = postRow();
        when(postsQuery.getResultList()).thenReturn(List.of(row));

        repository.searchPosts("maria", 0, 10, 7L, SearchFilters.defaults());

        verify(postsQuery).setHint(TIMEOUT_HINT, SearchRepository.QUERY_TIMEOUT_MS);
    }

    @Test
    void buscaDePortfoliosAplicaHintDeTimeout() {
        @SuppressWarnings("unchecked")
        TypedQuery<Tuple> query = pagedTypedQuery();
        when(em.createQuery(anyString(), eq(Tuple.class))).thenReturn(query);
        when(query.getResultList()).thenReturn(List.of());

        repository.searchPortfolios("maria", 0, 10, 7L, SearchFilters.defaults());

        verify(query).setHint(TIMEOUT_HINT, SearchRepository.QUERY_TIMEOUT_MS);
    }

    private Query pagedQuery() {
        Query query = mock(Query.class);
        when(query.getParameters()).thenReturn(Set.of());
        when(query.setHint(anyString(), any())).thenReturn(query);
        when(query.setFirstResult(anyInt())).thenReturn(query);
        when(query.setMaxResults(anyInt())).thenReturn(query);
        return query;
    }

    @SuppressWarnings("unchecked")
    private TypedQuery<Tuple> pagedTypedQuery() {
        TypedQuery<Tuple> query = mock(TypedQuery.class);
        when(query.getParameters()).thenReturn(Set.of());
        when(query.setHint(anyString(), any())).thenReturn(query);
        when(query.setFirstResult(anyInt())).thenReturn(query);
        when(query.setMaxResults(anyInt())).thenReturn(query);
        return query;
    }

    private Tuple postRow() {
        Tuple row = mock(Tuple.class);
        when(row.get("post_id")).thenReturn(1L);
        return row;
    }
}
