package com.myportfy.search.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.search.api.request.SearchFilters;
import com.myportfy.search.api.response.SearchPage;
import com.myportfy.search.api.response.SearchResponse;
import com.myportfy.search.infrastructure.SearchRepository;
import org.springframework.stereotype.Service;

/**
 * Busca global no servidor: usuários, postagens e portfólios.
 * Termo com menos de 3 caracteres retorna vazio, sem tocar o banco:
 * com 2 caracteres o índice trigram tem seletividade péssima e a
 * busca curta é justamente a que mais varre (#839). Tamanho de
 * página limitado. Somente dados públicos são projetados.
 *
 * <p>Exceção da #1196: sem termo (ou com termo curto), o filtro de
 * categoria sozinho lista as postagens da categoria — é a chegada
 * do clique numa hashtag do post, que abre a busca já filtrada.
 * A exceção é só das postagens e só com categoria: usuários e
 * portfólios continuam exigindo o termo mínimo, e filtro nenhum
 * além da categoria destrava a listagem sem termo.
 *
 * <p>Sem {@code @Transactional} aqui (#1002): a transação readOnly
 * é por método do {@link SearchRepository}, para a conexão do pool
 * ficar presa só durante as consultas de cada seção — os métodos
 * do repositório devolvem páginas de DTO já materializadas, nada
 * lazy escapa da transação.
 */
@Service
public class SearchService {

    /** Termo mínimo da busca; o front espelha a mesma regra (#839). */
    static final int MIN_QUERY_LENGTH = 3;

    public enum Type {
        ALL,
        USERS,
        POSTS,
        PORTFOLIOS
    }

    private final SearchRepository repository;
    private final CurrentUserProvider currentUser;

    public SearchService(SearchRepository repository, CurrentUserProvider currentUser) {
        this.repository = repository;
        this.currentUser = currentUser;
    }

    public SearchResponse search(String rawQuery, Type type, int page, int size, SearchFilters filters) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);
        SearchFilters active = filters == null ? SearchFilters.defaults() : filters;
        boolean termSearchable = query.length() >= MIN_QUERY_LENGTH;
        // Sem termo, cada filtro sustenta a busca na seção a que se
        // aplica (#1229, generalizando o caso da categoria da #1196):
        // categoria e foto listam postagens; portfólio e quem não
        // sigo listam usuários. Ordenação sozinha não sustenta: ela
        // não filtra nada. O restante segue a regra do #839.
        boolean postsWithoutTerm = !termSearchable && (active.categoryId() != null || active.hasPhoto());
        boolean usersWithoutTerm = !termSearchable && (active.onlyWithPortfolio() || active.onlyNotFollowing());
        if (!termSearchable && !postsWithoutTerm && !usersWithoutTerm) {
            return new SearchResponse(
                    SearchPage.empty(safePage), SearchPage.empty(safePage), SearchPage.empty(safePage));
        }
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        return new SearchResponse(
                (termSearchable || usersWithoutTerm) && (type == Type.ALL || type == Type.USERS)
                        ? repository.searchUsers(query, safePage, safeSize, viewerId, active)
                        : SearchPage.empty(safePage),
                (type == Type.ALL || type == Type.POSTS) && (termSearchable || postsWithoutTerm)
                        ? repository.searchPosts(query, safePage, safeSize, viewerId, active)
                        : SearchPage.empty(safePage),
                termSearchable && (type == Type.ALL || type == Type.PORTFOLIOS)
                        ? repository.searchPortfolios(query, safePage, safeSize, viewerId, active)
                        : SearchPage.empty(safePage));
    }
}
