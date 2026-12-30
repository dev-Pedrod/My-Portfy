package com.myportfy.search.infrastructure;

import com.myportfy.search.api.request.SearchFilters;
import jakarta.annotation.PostConstruct;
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
 * <p>Por isso as duas consultas rodam uma vez cada, em sequência, na
 * inicialização deste bean: o {@code @PostConstruct} executa durante
 * a inicialização dos beans, antes de o servidor web aceitar
 * requisições, então nenhum tráfego disputa o primeiro parse. A
 * busca de usuários fica de fora porque é SQL nativo (sem ANTLR).
 * Falha no aquecimento nunca derruba a subida: sem ele, o custo é
 * só o parse frio voltar para a primeira busca.
 */
@Component
@Slf4j
public class SearchQueryWarmUp {

    /** Termo qualquer: a JPQL é constante, o parse não depende do termo. */
    private static final String WARM_UP_TERM = "warmup";

    /** Mesmo sentinela do SearchService para "sem usuário logado". */
    private static final long NO_VIEWER = -1L;

    private final SearchRepository searchRepository;

    public SearchQueryWarmUp(SearchRepository searchRepository) {
        this.searchRepository = searchRepository;
    }

    @PostConstruct
    void warmUp() {
        // Sem filtros (#1144): aquece as JPQL do caminho padrão; as
        // variantes de filtro/ordenação são um conjunto fechado e
        // pequeno de textos, parseados uma vez cada no primeiro uso.
        warmUpSection(
                "postagens",
                () -> searchRepository.searchPosts(WARM_UP_TERM, 0, 1, NO_VIEWER, SearchFilters.defaults()));
        warmUpSection(
                "portfólios",
                () -> searchRepository.searchPortfolios(WARM_UP_TERM, 0, 1, NO_VIEWER, SearchFilters.defaults()));
        log.info("Busca aquecida na subida: cache de planos das JPQL de postagens e portfólios pronto.");
    }

    private void warmUpSection(String section, Runnable query) {
        try {
            query.run();
        } catch (RuntimeException failure) {
            log.warn("Aquecimento da busca ({}) falhou; o parse fica para a primeira busca real.", section, failure);
        }
    }
}
