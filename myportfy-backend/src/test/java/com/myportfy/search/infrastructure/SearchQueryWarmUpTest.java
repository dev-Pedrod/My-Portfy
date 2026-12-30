package com.myportfy.search.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.search.api.request.SearchFilters;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

/**
 * Regressão da #1106: sem o aquecimento na subida, o primeiro parse
 * das JPQL grandes da busca acontecia sob tráfego — e parses frios
 * concorrentes explodiam o cache de predição do ANTLR, retendo
 * ~166 MB vivos até o OutOfMemoryError que derrubou a API. Este
 * teste sobe um contexto próprio (banco H2 exclusivo, vazio) e
 * prova que, ao fim da subida, os planos das duas JPQL já estão no
 * cache: executar cada busca pela primeira vez no teste não pode
 * registrar nenhum miss no cache de planos. Se o componente de
 * aquecimento sumir, os dois misses aparecem e o teste falha.
 */
@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(properties = "spring.datasource.url=jdbc:h2:mem:warmup1106;DB_CLOSE_DELAY=-1;MODE=PostgreSQL")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SearchQueryWarmUpTest {

    @Autowired
    private ApplicationContext context;

    @Autowired
    private SearchRepository repository;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Test
    void subidaDeixaCacheDePlanosDasDuasJpqlDaBuscaQuente() {
        assertThat(context.getBean(SearchQueryWarmUp.class)).isNotNull();

        Statistics statistics =
                entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        long missesAntes = statistics.getQueryPlanCacheMissCount();
        long hitsAntes = statistics.getQueryPlanCacheHitCount();

        repository.searchPosts("warmup", 0, 1, -1L, SearchFilters.defaults());
        repository.searchPortfolios("warmup", 0, 1, -1L, SearchFilters.defaults());

        assertThat(statistics.getQueryPlanCacheMissCount())
                .as("nenhum parse novo: as duas JPQL foram parseadas no aquecimento da subida")
                .isEqualTo(missesAntes);
        assertThat(statistics.getQueryPlanCacheHitCount())
                .as("as duas execuções do teste reusam os planos do aquecimento")
                .isGreaterThanOrEqualTo(hitsAntes + 2);
    }

    @Test
    void falhaNumaSecaoNaoImpedeAOutraNemDerrubaAChamada() {
        SearchRepository failing = mock(SearchRepository.class);
        when(failing.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenThrow(new IllegalStateException("banco fora do ar"));
        SearchQueryWarmUp warmUp = new SearchQueryWarmUp(failing);

        assertThatCode(warmUp::warmUp).doesNotThrowAnyException();

        verify(failing).searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any());
    }
}
