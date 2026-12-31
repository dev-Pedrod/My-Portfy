package com.myportfy.search.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.search.api.request.SearchFilters;
import jakarta.persistence.EntityManagerFactory;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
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
 *
 * <p>Revisão da #1169: a #1144 multiplicou os textos de
 * {@code searchPosts} (12) e o aquecimento cobria só o padrão; as
 * variantes restantes parseavam a frio no primeiro uso, numa
 * instância já encostada no teto de memória. Os testes novos fixam
 * o conjunto aquecido: executar TODAS as variantes depois da subida
 * não pode registrar miss nenhum, e a contagem de chamadas do
 * aquecimento é exatamente 12 + 3 — se uma ordenação ou dimensão de
 * filtro nova nascer no repositório, este teste quebra até o
 * aquecimento cobrir o texto novo.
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
    void subidaDeixaCacheDePlanosDeTodasAsVariantesQuente() {
        Statistics statistics =
                entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        long missesAntes = statistics.getQueryPlanCacheMissCount();
        long hitsAntes = statistics.getQueryPlanCacheHitCount();

        // Os conjuntos são montados aqui, do produto cartesiano,
        // sem reusar as listas do componente: se o aquecimento
        // encolher, as variantes que faltarem parseiam nesta
        // execução e o miss aparece.
        List<SearchFilters> posts = new ArrayList<>();
        for (SearchFilters.Sort sort : SearchFilters.Sort.values()) {
            for (Long categoryId : new Long[] {null, -1L}) {
                for (boolean hasPhoto : new boolean[] {false, true}) {
                    posts.add(new SearchFilters(sort, categoryId, hasPhoto, false, false));
                }
            }
        }
        List<SearchFilters> portfolios = Arrays.stream(SearchFilters.Sort.values())
                .map(sort -> new SearchFilters(sort, null, false, false, false))
                .toList();
        assertThat(posts)
                .as("textos de searchPosts: 3 ordenações × categoria × foto")
                .hasSize(12);
        assertThat(portfolios).as("textos de searchPortfolios: 3 ordenações").hasSize(3);

        for (SearchFilters filters : posts) {
            repository.searchPosts("warmup", 0, 1, -1L, filters);
        }
        for (SearchFilters filters : portfolios) {
            repository.searchPortfolios("warmup", 0, 1, -1L, filters);
        }

        assertThat(statistics.getQueryPlanCacheMissCount())
                .as("nenhum parse novo: as 15 variantes foram parseadas no aquecimento da subida (#1169)")
                .isEqualTo(missesAntes);
        assertThat(statistics.getQueryPlanCacheHitCount())
                .as("as 15 execuções do teste reusam os planos do aquecimento")
                .isGreaterThanOrEqualTo(hitsAntes + 15);
    }

    @Test
    void aquecimentoChamaExatamenteAsVariantesQueORepositorioMonta() {
        SearchRepository repository = mock(SearchRepository.class);
        new SearchQueryWarmUp(repository).warmUp();

        ArgumentCaptor<SearchFilters> postsCaptor = ArgumentCaptor.forClass(SearchFilters.class);
        verify(repository, times(12)).searchPosts(anyString(), anyInt(), anyInt(), anyLong(), postsCaptor.capture());
        Set<String> postCombos = postsCaptor.getAllValues().stream()
                .map(f -> f.sort() + "|categoria=" + (f.categoryId() != null) + "|foto=" + f.hasPhoto())
                .collect(Collectors.toSet());
        assertThat(postCombos)
                .as("produto cartesiano completo: toda ordenação × categoria × foto aparece uma vez")
                .hasSize(12);
        for (SearchFilters.Sort sort : SearchFilters.Sort.values()) {
            for (boolean categoria : new boolean[] {false, true}) {
                for (boolean foto : new boolean[] {false, true}) {
                    assertThat(postCombos).contains(sort + "|categoria=" + categoria + "|foto=" + foto);
                }
            }
        }
        Set<Long> sentinelas = postsCaptor.getAllValues().stream()
                .map(SearchFilters::categoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        assertThat(sentinelas)
                .as("um único id sentinela de categoria em todas as variantes")
                .hasSize(1);

        ArgumentCaptor<SearchFilters> portfoliosCaptor = ArgumentCaptor.forClass(SearchFilters.class);
        verify(repository, times(3))
                .searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), portfoliosCaptor.capture());
        assertThat(portfoliosCaptor.getAllValues().stream()
                        .map(SearchFilters::sort)
                        .collect(Collectors.toSet()))
                .as("portfólios aquecem nas 3 ordenações")
                .containsExactlyInAnyOrder(SearchFilters.Sort.values());
    }

    @Test
    void falhaNumaSecaoNaoImpedeAOutraNemDerrubaAChamada() {
        SearchRepository failing = mock(SearchRepository.class);
        when(failing.searchPosts(anyString(), anyInt(), anyInt(), anyLong(), any()))
                .thenThrow(new IllegalStateException("banco fora do ar"));
        SearchQueryWarmUp warmUp = new SearchQueryWarmUp(failing);

        assertThatCode(warmUp::warmUp).doesNotThrowAnyException();

        verify(failing, atLeastOnce()).searchPortfolios(anyString(), anyInt(), anyInt(), anyLong(), any());
    }
}
