package com.myportfy.content.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.FeedPage;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.application.CommentQueries;
import com.myportfy.shared.domain.InteractionException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Feed por cursor (keyset) com projeção DTO única. */
@Service
@Slf4j
public class LoadFeed {

    private final CurrentUserProvider currentUser;
    private final FeedQueryRepository feedQuery;
    private final CommentQueries commentQueries;

    public LoadFeed(CurrentUserProvider currentUser, FeedQueryRepository feedQuery, CommentQueries commentQueries) {
        this.currentUser = currentUser;
        this.feedQuery = feedQuery;
        this.commentQueries = commentQueries;
    }

    /**
     * Feed por cursor (keyset), projecao DTO unica sem COUNT: 1 query
     * com a minha reacao em LEFT JOIN na mesma projecao. Toda leitura
     * projeta direto do banco: o resultado e pessoal (o feed filtra
     * silenciados/bloqueados na propria projecao, #264), entao pagina
     * compartilhada vazaria conteudo escondido e quebraria o cursor.
     * Desde a #598 a leitura exige login; o ramo anonimo que usava a
     * pagina base em cache saiu na #623.
     */
    @Transactional(readOnly = true)
    public FeedPage feed(String cursorRaw, Integer sizeRaw, String search, Long categoryId, String categoryName) {
        return feed(cursorRaw, sizeRaw, search, categoryId, categoryName, null);
    }

    @Transactional(readOnly = true)
    public FeedPage feed(
            String cursorRaw, Integer sizeRaw, String search, Long categoryId, String categoryName, String scope) {
        return feed(cursorRaw, sizeRaw, search, categoryId, categoryName, scope, null);
    }

    /**
     * Escopo do feed: {@code general} (padrão) ou {@code following}
     * (exige login; posts de quem sigo e os meus, fanout-on-read em
     * 1 query de projeção). Ordenação: {@code recent} (padrão, keyset
     * created_at/id) ou {@code relevant} (score sobre contadores
     * desnormalizados, janela de 30 dias, cursor com asOf fixo +
     * score + id).
     */
    @Transactional(readOnly = true)
    public FeedPage feed(
            String cursorRaw,
            Integer sizeRaw,
            String search,
            Long categoryId,
            String categoryName,
            String scope,
            String sort) {
        boolean following = parseScope(scope);
        boolean relevant = parseSort(sort);
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        String term = FeedSearchTerms.normalizeSearch(search);
        String category = FeedSearchTerms.normalizeCategoryName(categoryName);
        if (following && currentUser.id() == null) {
            throw new InteractionException(
                    org.springframework.http.HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Você precisa estar logado para ver o feed Seguindo.");
        }
        return relevant
                ? loadRelevantFeed(cursorRaw, size, term, categoryId, category, following)
                : loadFeed(FeedCursors.FeedCursor.decode(cursorRaw), size, term, categoryId, category, following);
    }

    private static boolean parseSort(String sort) {
        if (sort == null
                || sort.isBlank()
                || sort.equalsIgnoreCase("recent")
                // Legado do Pageable do Spring que clientes antigos
                // ainda mandam: equivale a mais recentes.
                || sort.equalsIgnoreCase("createdAt,desc")
                || sort.equalsIgnoreCase("createdAt")) {
            return false;
        }
        if (sort.equalsIgnoreCase("relevant")) {
            return true;
        }
        throw InteractionException.unprocessable("INVALID_FEED_SORT", "Ordenação do feed inválida.");
    }

    private FeedPage loadRelevantFeed(
            String cursorRaw, int size, String term, Long categoryId, String category, boolean followingOnly) {
        log.info("Fetching relevant posts (search={}, categoryId={}, category={})", term, categoryId, category);
        FeedCursors.RelevantCursor cursor = FeedCursors.RelevantCursor.decode(cursorRaw);
        java.time.LocalDateTime asOf =
                cursor == null ? java.time.LocalDateTime.now(java.time.ZoneOffset.UTC) : cursor.asOf();
        Long me = currentUser.id();
        var rows = feedQuery.feedRelevant(
                me == null ? -1L : me,
                asOf,
                cursor == null ? Double.MAX_VALUE : cursor.score(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1,
                term == null ? null : "%" + term + "%",
                categoryId,
                category,
                followingOnly);
        boolean hasNext = rows.size() > size;
        var page = hasNext ? rows.subList(0, size) : rows;
        List<PostResponse> content =
                page.stream().map(FeedQueryRepository.ScoredPost::post).toList();
        attachTopComments(content);
        String nextCursor =
                hasNext && !page.isEmpty() ? FeedCursors.RelevantCursor.encode(asOf, page.get(page.size() - 1)) : null;
        return FeedPage.of(content, nextCursor);
    }

    private static boolean parseScope(String scope) {
        if (scope == null || scope.isBlank() || scope.equalsIgnoreCase("general")) {
            return false;
        }
        if (scope.equalsIgnoreCase("following")) {
            return true;
        }
        throw InteractionException.unprocessable("INVALID_FEED_SCOPE", "Escopo de feed inválido.");
    }

    private FeedPage loadFeed(
            FeedCursors.FeedCursor cursor,
            int size,
            String term,
            Long categoryId,
            String category,
            boolean followingOnly) {
        log.info("Fetching posts (search={}, categoryId={}, category={})", term, categoryId, category);
        Long me = currentUser.id();
        List<PostResponse> rows = feedQuery.feed(
                me == null ? -1L : me,
                cursor == null ? FeedCursors.FeedCursor.FIRST_AT : cursor.createdAt(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1,
                term == null ? null : "%" + term + "%",
                categoryId,
                category,
                followingOnly);
        boolean hasNext = rows.size() > size;
        List<PostResponse> content = hasNext ? new ArrayList<>(rows.subList(0, size)) : rows;
        attachTopComments(content);
        String nextCursor =
                hasNext && !content.isEmpty() ? FeedCursors.FeedCursor.encode(content.get(content.size() - 1)) : null;
        return FeedPage.of(content, nextCursor);
    }

    /**
     * Comentário relevante embutido (#644): a mesma seleção em lote
     * que o endpoint aposentado fazia — 1 query para a página inteira,
     * feed em 2 queries no total, dentro do orçamento.
     */
    private void attachTopComments(List<PostResponse> content) {
        if (content.isEmpty()) return;
        Map<Long, CommentResponse> byPost = commentQueries.topComments(
                content.stream().map(PostResponse::getId).toList());
        for (PostResponse post : content) {
            CommentResponse top = byPost.get(post.getId());
            if (top != null) post.setTopComment(top);
        }
    }

    /**
     * Cursor opaco do feed: (createdAt com precisao total, id). O
     * Cursor generico usa epochMilli e truncaria os microssegundos de
     * _post.created_at, pulando posts do mesmo milissegundo.
     */
}
