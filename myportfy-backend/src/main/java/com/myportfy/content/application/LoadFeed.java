package com.myportfy.content.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.CachedFeedPage;
import com.myportfy.content.api.response.FeedPage;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.domain.InteractionException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Feed por cursor com cache da primeira página pública. */
@Service
@Slf4j
public class LoadFeed {

    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final FeedQueryRepository feedQuery;

    public LoadFeed(CurrentUserProvider currentUser, DistributedCache cache, FeedQueryRepository feedQuery) {
        this.currentUser = currentUser;
        this.cache = cache;
        this.feedQuery = feedQuery;
    }

    /**
     * Feed publico por cursor (keyset), projecao DTO unica sem COUNT:
     * anonimo 1 query (0 com cache quente), logado 1 query com a
     * minha reacao em LEFT JOIN na mesma projecao. A primeira pagina
     * base (sem dado pessoal) fica 60s no cache distribuido e so o
     * anonimo a usa: o feed logado filtra silenciados/bloqueados na
     * propria projecao (#264), entao pagina compartilhada vazaria
     * conteudo escondido e quebraria o cursor. Logado sempre projeta
     * (1 query, mesmo orcamento).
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
     * Escopo do feed: {@code general} (padrão, público e cacheado) ou
     * {@code following} (exige login; posts de quem sigo e os meus,
     * fanout-on-read em 1 query de projeção, sem cache compartilhado
     * porque o resultado é pessoal). Ordenação: {@code recent}
     * (padrão, keyset created_at/id) ou {@code relevant} (score sobre
     * contadores desnormalizados, janela de 30 dias, cursor com asOf
     * fixo + score + id; global no escopo geral, portanto cacheável
     * para o anônimo como o feed atual).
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
        boolean hasCursor = cursorRaw != null && !cursorRaw.isBlank();
        if (following && currentUser.id() == null) {
            throw new InteractionException(
                    org.springframework.http.HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Você precisa estar logado para ver o feed Seguindo.");
        }
        if (following || hasCursor || currentUser.id() != null) {
            return relevant
                    ? loadRelevantFeed(cursorRaw, size, term, categoryId, category, following)
                    : loadFeed(
                            FeedCursors.FeedCursor.decode(cursorRaw),
                            size,
                            term,
                            categoryId,
                            category,
                            !hasCursor,
                            following);
        }
        String key = "content:feed:public:" + (relevant ? "relevant:" : "") + size + ":" + term + ":" + categoryId + ":"
                + category;
        java.util.Optional<CachedFeedPage> cached = cache.get(key, CachedFeedPage.class);
        if (cached.isPresent()) {
            return FeedPage.of(cached.get().content(), cached.get().nextCursor(), size, true);
        }
        FeedPage page = relevant
                ? loadRelevantFeed(null, size, term, categoryId, category, false)
                : loadFeed(null, size, term, categoryId, category, true, false);
        // So o anonimo chega aqui: a copia em cache nao tem dado pessoal.
        cache.put(
                key,
                new CachedFeedPage(
                        page.content().stream().map(LoadFeed::stripped).toList(), page.nextCursor()),
                Duration.ofSeconds(60));
        return page;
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
        List<PostResponse> content = page.stream()
                .map(com.myportfy.content.infrastructure.FeedQueryRepository.ScoredPost::post)
                .toList();
        String nextCursor =
                hasNext && !page.isEmpty() ? FeedCursors.RelevantCursor.encode(asOf, page.get(page.size() - 1)) : null;
        return FeedPage.of(content, nextCursor, size, cursor == null);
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
            boolean first,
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
        String nextCursor =
                hasNext && !content.isEmpty() ? FeedCursors.FeedCursor.encode(content.get(content.size() - 1)) : null;
        return FeedPage.of(content, nextCursor, size, first);
    }

    /** Copia sem dado pessoal, para a pagina base do cache. */
    private static PostResponse stripped(PostResponse dto) {
        PostResponse copy = copyOf(dto);
        copy.setReactedByMe(false);
        copy.setMyReactionType(null);
        copy.setFavoritedByMe(false);
        if (copy.getAuthor() != null) {
            copy.getAuthor().setFollowedByMe(false);
            copy.getAuthor().setMutedByMe(false);
            copy.getAuthor().setBlockedByMe(false);
        }
        return copy;
    }

    private static PostResponse copyOf(PostResponse dto) {
        PostResponse copy = new PostResponse();
        copy.setId(dto.getId());
        copy.setCreatedAt(dto.getCreatedAt());
        copy.setUpdatedAt(dto.getUpdatedAt());
        copy.setDisabledAt(dto.getDisabledAt());
        copy.setTitle(dto.getTitle());
        copy.setContent(dto.getContent());
        copy.setImageURL(dto.getImageURL());
        if (dto.getAuthor() != null) {
            com.myportfy.account.api.response.UserResponse author = new com.myportfy.account.api.response.UserResponse(
                    dto.getAuthor().getId(),
                    dto.getAuthor().getCreatedAt(),
                    dto.getAuthor().getUpdatedAt(),
                    dto.getAuthor().getDisabledAt(),
                    dto.getAuthor().getUsername(),
                    dto.getAuthor().getFullName(),
                    dto.getAuthor().getProfilePictureURL(),
                    dto.getAuthor().getGender());
            author.setFollowedByMe(dto.getAuthor().isFollowedByMe());
            author.setMutedByMe(dto.getAuthor().isMutedByMe());
            author.setBlockedByMe(dto.getAuthor().isBlockedByMe());
            copy.setAuthor(author);
        }
        copy.setCategories(dto.getCategories());
        copy.setReactionCount(dto.getReactionCount());
        copy.setReactionTypes(dto.getReactionTypes());
        copy.setCommentCount(dto.getCommentCount());
        copy.setFavoritedByMe(dto.isFavoritedByMe());
        return copy;
    }

    /**
     * Cursor opaco do feed: (createdAt com precisao total, id). O
     * Cursor generico usa epochMilli e truncaria os microssegundos de
     * _post.created_at, pulando posts do mesmo milissegundo.
     */
}
