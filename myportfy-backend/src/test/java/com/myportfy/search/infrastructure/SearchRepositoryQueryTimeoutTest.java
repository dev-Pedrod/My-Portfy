package com.myportfy.search.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
import jakarta.persistence.TypedQuery;
import java.util.List;
import java.util.Set;
import java.util.UUID;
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
    private final SearchRepository repository = new SearchRepository();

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

        repository.searchUsers("maria", 0, 10, 7L);

        verify(query).setHint(TIMEOUT_HINT, SearchRepository.QUERY_TIMEOUT_MS);
    }

    @Test
    void buscaDePostagensECategoriasAplicamHintDeTimeout() {
        @SuppressWarnings("unchecked")
        TypedQuery<Tuple> postsQuery = pagedTypedQuery();
        @SuppressWarnings("unchecked")
        TypedQuery<Tuple> categoriesQuery = mock(TypedQuery.class);
        when(em.createQuery(argThat(sql -> sql != null && sql.contains("category_name")), eq(Tuple.class)))
                .thenReturn(categoriesQuery);
        when(em.createQuery(argThat(sql -> sql != null && !sql.contains("category_name")), eq(Tuple.class)))
                .thenReturn(postsQuery);
        when(categoriesQuery.setHint(anyString(), any())).thenReturn(categoriesQuery);
        when(categoriesQuery.setParameter(anyString(), any())).thenReturn(categoriesQuery);
        when(categoriesQuery.getResultList()).thenReturn(List.of());
        Tuple row = postRow();
        when(postsQuery.getResultList()).thenReturn(List.of(row));

        repository.searchPosts("maria", 0, 10, 7L);

        verify(postsQuery).setHint(TIMEOUT_HINT, SearchRepository.QUERY_TIMEOUT_MS);
        verify(categoriesQuery).setHint(TIMEOUT_HINT, SearchRepository.QUERY_TIMEOUT_MS);
    }

    @Test
    void buscaDePortfoliosAplicaHintDeTimeout() {
        @SuppressWarnings("unchecked")
        TypedQuery<Tuple> query = pagedTypedQuery();
        when(em.createQuery(anyString(), eq(Tuple.class))).thenReturn(query);
        when(query.getResultList()).thenReturn(List.of());

        repository.searchPortfolios("maria", 0, 10, 7L);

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
        when(row.get("post_public_id")).thenReturn(UUID.randomUUID());
        when(row.get("post_title")).thenReturn("Maria");
        when(row.get("post_content")).thenReturn("conteudo");
        when(row.get("author_username")).thenReturn("maria");
        when(row.get("author_full_name")).thenReturn("Maria Silva");
        when(row.get("author_profile_pictureurl")).thenReturn(null);
        when(row.get("post_reaction_count")).thenReturn(3);
        when(row.get("post_comment_count")).thenReturn(2);
        return row;
    }
}
