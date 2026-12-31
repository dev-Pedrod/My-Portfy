package com.myportfy.search.infrastructure;

import com.myportfy.search.api.request.SearchFilters;
import jakarta.annotation.PostConstruct;
import java.util.ArrayList;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Aquecimento do cache de planos da busca na subida (#1106).
 *
 * <p>As JPQL grandes de {@code searchPosts} e {@code searchPortfolios}
 * são montadas como texto constante e parseadas pelo ANTLR do
 * Hibernate na primeira execução. Parse frio CONCORRENTE explode o
 * cache compartilhado de predição (ATN/DFA): no experimento local da
 * #1106, as primeiras buscas concorrentes de uma JVM fria reteram
 * ~166 MB de estruturas {@code PredictionContext} vivas em ~15 s e a
 * JVM morreu com {@code OutOfMemoryError} — foi assim que a API caiu
 * ao vivo três vezes em 30/12/2026, inclusive uma instância recém
 * reiniciada, sem nenhum upload envolvido. Com o cache quente
 * (primeiro parse sequencial), a mesma rajada concorrente não cresce
 * nada: o controle do experimento sobreviveu a 150+ buscas
 * concorrentes com o conjunto vivo estável.
 *
 * <p>Por isso TODOS os textos que as duas consultas montam rodam uma
 * vez cada, em sequência, na inicialização deste bean: o
 * {@code @PostConstruct} executa durante a inicialização dos beans,
 * antes de o servidor web aceitar requisições, então nenhum tráfego
 * disputa o primeiro parse. A busca de usuários fica de fora porque
 * é SQL nativo (sem ANTLR). Falha no aquecimento nunca derruba a
 * subida: sem ele, o custo é só o parse frio voltar para a primeira
 * busca.
 *
 * <p>Revisão da #1169 (30/12/2026): a #1144 multiplicou os textos de
 * {@code searchPosts} (ordenação × categoria × foto = 12) e este
 * aquecimento cobria só o padrão, sem filtro — as outras 11
 * variantes continuavam com parse frio no primeiro uso, numa
 * instância cuja soma de memória em rajada já encosta nos 512 MB do
 * plano free. Aquecer o conjunto inteiro é o que fecha essa porta:
 * postagens são 12 textos e portfólios, 3 (só a ordenação muda o
 * texto). {@code SearchQueryWarmUpTest} fixa os dois conjuntos.
 */
@Component
@Slf4j
public class SearchQueryWarmUp {

    /** Termo qualquer: a JPQL é constante, o parse não depende do termo. */
    private static final String WARM_UP_TERM = "warmup";

    /** Mesmo sentinela do SearchService para "sem usuário logado". */
    private static final long NO_VIEWER = -1L;

    /** Categoria inexistente: só exercita o texto da JPQL com categoria, sem casar linha. */
    private static final long WARM_UP_CATEGORY_ID = -1L;

    private final SearchRepository searchRepository;

    public SearchQueryWarmUp(SearchRepository searchRepository) {
        this.searchRepository = searchRepository;
    }

    @PostConstruct
    void warmUp() {
        for (SearchFilters filters : postVariants()) {
            warmUpCall("postagens", () -> searchRepository.searchPosts(WARM_UP_TERM, 0, 1, NO_VIEWER, filters));
        }
        for (SearchFilters filters : portfolioVariants()) {
            warmUpCall("portfólios", () -> searchRepository.searchPortfolios(WARM_UP_TERM, 0, 1, NO_VIEWER, filters));
        }
        log.info("Busca aquecida na subida: cache de planos das JPQL de postagens e portfólios pronto.");
    }

    /** Os 12 textos de {@code searchPosts}: 3 ordenações × categoria (sem/com) × foto (sem/com). */
    static List<SearchFilters> postVariants() {
        List<SearchFilters> variants = new ArrayList<>();
        for (SearchFilters.Sort sort : SearchFilters.Sort.values()) {
            for (Long categoryId : new Long[] {null, WARM_UP_CATEGORY_ID}) {
                for (boolean hasPhoto : new boolean[] {false, true}) {
                    variants.add(new SearchFilters(sort, categoryId, hasPhoto, false, false));
                }
            }
        }
        return variants;
    }

    /** Os 3 textos de {@code searchPortfolios}: categoria e foto não se aplicam; só a ordenação. */
    static List<SearchFilters> portfolioVariants() {
        List<SearchFilters> variants = new ArrayList<>();
        for (SearchFilters.Sort sort : SearchFilters.Sort.values()) {
            variants.add(new SearchFilters(sort, null, false, false, false));
        }
        return variants;
    }

    private void warmUpCall(String section, Runnable query) {
        try {
            query.run();
        } catch (RuntimeException failure) {
            log.warn("Aquecimento da busca ({}) falhou; o parse fica para a primeira busca real.", section, failure);
        }
    }
}
