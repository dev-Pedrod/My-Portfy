package com.myportfy.content.application;

import static org.junit.jupiter.api.Assertions.*;

import com.myportfy.content.domain.Post;
import com.myportfy.shared.domain.InteractionException;
import org.junit.jupiter.api.Test;

/**
 * Regressão da #1042: o conteúdo virou opcional (post só com foto
 * ou só com título) e a normalização não pode quebrar sobre o
 * nulo — era o 500 ao postar foto sem descrição — nem gravar
 * string vazia no lugar dele.
 */
class PostPreparationTest {

    private static Post post(String title, String content) {
        Post post = new Post();
        post.setTitle(title);
        post.setContent(content);
        return post;
    }

    @Test
    void conteudoNuloNormalizaSemQuebrar() {
        Post post = post("Só título", null);

        PostPreparation.normalizeContent(post);

        assertNull(post.getContent());
        assertEquals("Só título", post.getTitle());
    }

    @Test
    void conteudoSoEspacosViraNulo() {
        Post post = post(null, "   ");

        PostPreparation.normalizeContent(post);

        assertNull(post.getContent());
        assertEquals("", post.getTitle());
    }

    @Test
    void marcacaoSemTextoPuroViraNulo() {
        Post post = post(null, "rich:v1:<p></p>");

        PostPreparation.normalizeContent(post);

        assertNull(post.getContent());
    }

    @Test
    void conteudoComTextoSobreviveSanitizado() {
        Post post = post(null, "rich:v1:<p>olá</p><script>alert(1)</script>");

        PostPreparation.normalizeContent(post);

        assertEquals("rich:v1:<p>olá</p>", post.getContent());
    }

    @Test
    void textoPuroAcimaDoLimiteSegueBarrado() {
        Post post = post(null, "a".repeat(1501));

        InteractionException ex =
                assertThrows(InteractionException.class, () -> PostPreparation.normalizeContent(post));

        assertEquals("POST_CONTENT_LENGTH", ex.getCode());
    }

    @Test
    void invarianteBarraSoOTotalmenteVazio() {
        InteractionException ex =
                assertThrows(InteractionException.class, () -> PostPreparation.requireNotEmpty("", null, false));
        assertEquals("POST_EMPTY", ex.getCode());
        assertEquals("A publicação está vazia.", ex.getMessage());

        assertDoesNotThrow(() -> PostPreparation.requireNotEmpty("Título", null, false));
        assertDoesNotThrow(() -> PostPreparation.requireNotEmpty("", "texto", false));
        assertDoesNotThrow(() -> PostPreparation.requireNotEmpty("", null, true));
    }
}
