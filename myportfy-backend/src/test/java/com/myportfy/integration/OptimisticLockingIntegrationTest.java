package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Locking otimista das edições (#665): salvar com a versão que a
 * tela carregou funciona; salvar com a versão defasada é 409
 * EDIT_CONFLICT, nunca sobrescrita silenciosa. Sem versão no
 * request (cliente antigo), a edição segue valendo. E o contador
 * incrementado por update atômico entre a leitura e a edição não
 * se perde no flush da entidade (colunas updatable=false).
 */
class OptimisticLockingIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    private LoginResult author;
    private LoginResult otherUser;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("dona", "dona@example.com");
        otherUser = registerConfirmAndLogin("vizinho", "vizinho@example.com");
    }

    private String createPost() throws Exception {
        String body =
                """
                {
                  "title": "Post da dona",
                  "content": "Conteudo original",
                  "categoriesId": []
                }
                """;
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse()
                .getHeader(HttpHeaders.LOCATION)
                .substring(result.getResponse().getHeader(HttpHeaders.LOCATION).lastIndexOf('/') + 1);
    }

    private String updatePostBody(Long version) {
        String versionField = version == null ? "" : ", \"version\": " + version;
        return """
                {
                  "title": "Titulo editado",
                  "content": "Conteudo editado",
                  "categoriesId": []
                %s
                }
                """
                .formatted(versionField);
    }

    @Test
    void detalheExpoeVersaoSoParaOAutor() throws Exception {
        String postId = createPost();

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(0));

        mockMvc.perform(get("/posts/" + postId).cookie(otherUser.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").doesNotExist());
    }

    @Test
    void segundaEdicaoDePostComAMesmaVersaoRetorna409() throws Exception {
        String postId = createPost();

        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePostBody(0L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.title").value("Titulo editado"));

        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePostBody(0L)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EDIT_CONFLICT"));

        // O conteúdo da primeira edição é o que ficou.
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.title").value("Titulo editado"));
    }

    @Test
    void edicaoDePostSemVersaoContinuaFuncionando() throws Exception {
        String postId = createPost();

        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePostBody(null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Titulo editado"));
    }

    @Test
    void incrementoAtomicoDeContadorSobreviveAEdicaoDoDono() throws Exception {
        String postId = createPost();
        Post post = postRepository.findByPublicId(UUID.fromString(postId)).orElseThrow();
        // Reação de terceiro entre a leitura e a edição: update
        // atômico direto na coluna, como o repositório de reações faz.
        postRepository.addReactionCount(post.getId(), 3);
        postRepository.addCommentCount(post.getId(), 2);
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePostBody(0L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(3))
                .andExpect(jsonPath("$.commentCount").value(2));

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(3))
                .andExpect(jsonPath("$.commentCount").value(2));

        Integer stored = postRepository.reactionCount(post.getId());
        assertThat(stored).isEqualTo(3);
    }

    @Test
    void segundaEdicaoDePerfilComAMesmaVersaoRetorna409() throws Exception {
        mockMvc.perform(get("/users/me").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(0));

        String firstEdit =
                """
                {
                  "fullName": "Maria Silva Souza",
                  "version": 0
                }
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(firstEdit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.fullName").value("Maria Silva Souza"));

        mockMvc.perform(put("/users/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(firstEdit))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EDIT_CONFLICT"));

        // Sem versão (cliente antigo), a edição segue funcionando.
        String legacyEdit =
                """
                {
                  "fullName": "Maria Silva Prado"
                }
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(legacyEdit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Maria Silva Prado"));
    }
}
