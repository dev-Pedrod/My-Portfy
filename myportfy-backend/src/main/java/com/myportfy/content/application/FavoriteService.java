package com.myportfy.content.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.response.FavoriteResponses.FavoritePage;
import com.myportfy.content.api.response.FavoriteResponses.FavoriteState;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FavoriteRepository;
import com.myportfy.shared.domain.InteractionException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Salvar post para ler depois, de forma privada: sem notificar o
 * autor e sem contador público. Escrita idempotente por IDs com
 * transação curta; lista em 1 query keyset.
 *
 * <p>Ameaça: enumerar posts salvos alheios — a lista é sempre do
 * dono da sessão, nunca de parâmetro. Favoritar exige login e
 * e-mail confirmado e entra no rate limit de conteúdo.</p>
 *
 * <p>Complexidade: escrita O(1) indexada; lista O(size).</p>
 */
@Service
public class FavoriteService {

    private static final Instant FIRST_AT = Instant.parse("9999-12-31T23:59:59Z");

    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final FavoriteRepository favorites;
    private final com.myportfy.content.infrastructure.PostRepository posts;
    private final PostViewTracker views;

    public FavoriteService(
            ConfirmedUser confirmedUser,
            CurrentUserProvider currentUser,
            FavoriteRepository favorites,
            com.myportfy.content.infrastructure.PostRepository posts,
            PostViewTracker views) {
        this.confirmedUser = confirmedUser;
        this.currentUser = currentUser;
        this.favorites = favorites;
        this.posts = posts;
        this.views = views;
    }

    /** Favoritar é idempotente: repetir não duplica nem muda a ordem. */
    @Transactional
    public FavoriteState favorite(long postId) {
        User me = confirmedUser.require();
        int inserted = favorites.insert(me.getId(), postId, Instant.now());
        if (inserted == 0 && !favorites.exists(me.getId(), postId)) {
            // Post inexistente ou autor com bloqueio: 404 genérico,
            // sem anunciar o motivo.
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        }
        if (inserted == 1) {
            posts.addFavoriteCount(postId, 1);
            views.saved(me.getId(), postId, true);
        }
        return new FavoriteState(publicIdOf(postId), true);
    }

    /** Desfavoritar é idempotente, mesmo se o post já sumiu. */
    @Transactional
    public FavoriteState unfavorite(long postId) {
        User me = confirmedUser.require();
        int removed = favorites.delete(me.getId(), postId);
        if (removed > 0) {
            posts.addFavoriteCount(postId, -1);
            views.saved(me.getId(), postId, false);
        }
        return new FavoriteState(publicIdOf(postId), false);
    }

    /** O estado devolve o identificador público (#569); post já removido devolve null. */
    private java.util.UUID publicIdOf(long postId) {
        return posts.findById(postId)
                .map(com.myportfy.content.domain.Post::getPublicId)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public FavoritePage favorites(String cursorRaw, Integer sizeRaw) {
        // Leitura da própria lista: só o id da sessão (sem carregar o
        // usuário), para a lista custar 1 query no total. Favoritar
        // já exigiu e-mail confirmado na escrita.
        Long meId = currentUser.id();
        if (meId == null) {
            throw new InteractionException(
                    org.springframework.http.HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado.");
        }
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        FavoriteCursor cursor = FavoriteCursor.decode(cursorRaw);
        List<FavoriteRepository.FavoriteRow> rows = favorites.favorites(
                meId,
                cursor == null ? FIRST_AT : cursor.at(),
                cursor == null ? Long.MAX_VALUE : cursor.postId(),
                size + 1);
        boolean hasNext = rows.size() > size;
        List<FavoriteRepository.FavoriteRow> page = hasNext ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !page.isEmpty() ? FavoriteCursor.encode(page.get(page.size() - 1)) : null;
        List<PostResponse> items =
                page.stream().map(FavoriteRepository.FavoriteRow::post).toList();
        return new FavoritePage(items, nextCursor);
    }

    /** Cursor opaco (favoritedAt com precisão total, postId). */
    private record FavoriteCursor(Instant at, long postId) {
        static String encode(FavoriteRepository.FavoriteRow last) {
            String raw = last.favoritedAt() + "|" + last.post().getId();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static FavoriteCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new FavoriteCursor(
                        Instant.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
