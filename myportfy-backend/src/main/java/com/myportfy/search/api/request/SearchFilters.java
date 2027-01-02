package com.myportfy.search.api.request;

/**
 * Filtros e ordenação da busca global (#1144), agrupados num objeto
 * só em vez de espalhar parâmetros pelas assinaturas: cada seção
 * consome os que lhe dizem respeito e ignora os demais — categoria
 * e "somente com foto" são das postagens; "somente com portfólio"
 * e "somente quem não sigo" são dos usuários; a ordenação por data
 * vale para as três seções. Nada aqui adiciona campo à resposta:
 * são só parâmetros de entrada, aplicados dentro das consultas.
 *
 * <p>Portfólios não têm filtro de categoria: o modelo atual não
 * guarda categoria nenhuma do portfólio (a vitrine da home é uma
 * lista fixa de cor e fontes no front, sem persistência), então
 * não há base para filtrar — inventar um campo seria prometer na
 * busca o que o produto não tem.
 */
public record SearchFilters(
        Sort sort, Long categoryId, boolean hasPhoto, boolean onlyWithPortfolio, boolean onlyNotFollowing) {

    /** Ordenação da busca: relevância (padrão) ou data de criação. */
    public enum Sort {
        RELEVANCE,
        NEWEST,
        OLDEST;

        /** Texto desconhecido cai na relevância, como o type inválido cai em ALL. */
        public static Sort parse(String raw) {
            if (raw == null) {
                return RELEVANCE;
            }
            try {
                return valueOf(raw.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                return RELEVANCE;
            }
        }
    }

    public static SearchFilters defaults() {
        return new SearchFilters(Sort.RELEVANCE, null, false, false, false);
    }
}
