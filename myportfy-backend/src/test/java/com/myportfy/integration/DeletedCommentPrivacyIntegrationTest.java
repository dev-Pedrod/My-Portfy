package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #634: comentário removido não expõe o autor — nem no objeto
 * author, nem no editedAt, nem pelo replyTo/menção automática das
 * respostas que apontam para ele. Vale para a leitura (raízes e
 * fio) e para as respostas de escrita (criar/editar resposta).
 */
class DeletedCommentPrivacyIntegrationTest extends IntegrationTestSupport {

    private String createPost(LoginResult author) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String comment(LoginResult author, String postId, String content, String parentPublicId) throws Exception {
        String body = parentPublicId == null
                ? "{\"content\":\"" + content + "\"}"
                : "{\"content\":\"" + content + "\",\"parentPublicId\":\"" + parentPublicId + "\"}";
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    private void deleteComment(LoginResult author, String postId, String commentId) throws Exception {
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + commentId).cookie(author.cookie()))
                .andExpect(status().isNoContent());
    }

    @Test
    void comentarioRemovidoNaoExpoeAutorNaListaDeRaizes() throws Exception {
        LoginResult dono = registerConfirmAndLogin("privdono", "privdono@example.com");
        LoginResult autor = registerConfirmAndLogin("privautor", "privautor@example.com");
        LoginResult outra = registerConfirmAndLogin("privoutra", "privoutra@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "vou sumir", null);
        // Resposta viva sustenta o placeholder na lista de raízes
        // (#803): removido sem resposta viva some da lista; com
        // resposta, fica o placeholder — e ele não expõe o autor.
        comment(outra, postId, "ainda falo", root);

        // Editado (editedAt preenchido) e reagido antes de remover:
        // nada disso pode vazar no placeholder.
        mockMvc.perform(put("/posts/" + postId + "/comments/" + root)
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"vou sumir mesmo\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.editedAt").exists());
        reactToCommentViaBatch(outra, root, "\uD83D\uDC4F").andExpect(status().isOk());

        deleteComment(autor, postId, root);

        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments").cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].deleted").value(true))
                .andExpect(jsonPath("$.items[0].author").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[0].content").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[0].imageUrl").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[0].editedAt").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[0].reactionCount").value(0))
                .andExpect(jsonPath("$.items[0].reactionSummary.length()").value(0))
                .andExpect(jsonPath("$.items[0].replyTo").value(org.hamcrest.Matchers.nullValue()))
                .andReturn();
        assertThat(result.getResponse().getContentAsString()).doesNotContain("privautor");
    }

    @Test
    void respostaAComentarioRemovidoNaoExpoeAutorNoFio() throws Exception {
        LoginResult dono = registerConfirmAndLogin("privdono2", "privdono2@example.com");
        LoginResult autor = registerConfirmAndLogin("privautor2", "privautor2@example.com");
        LoginResult resp = registerConfirmAndLogin("privresp2", "privresp2@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "raiz removida", null);
        comment(resp, postId, "concordo", root);

        deleteComment(autor, postId, root);

        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments/" + root + "/replies")
                        .cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].deleted").value(true))
                .andExpect(jsonPath("$.items[0].author").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[1].content").value("concordo"))
                .andExpect(jsonPath("$.items[1].replyTo").value(org.hamcrest.Matchers.nullValue()))
                .andReturn();
        assertThat(result.getResponse().getContentAsString()).doesNotContain("privautor2");
    }

    @Test
    void escritaDeRespostaNaoExpoeAutorDeComentarioRemovido() throws Exception {
        LoginResult dono = registerConfirmAndLogin("privdono3", "privdono3@example.com");
        LoginResult autor = registerConfirmAndLogin("privautor3", "privautor3@example.com");
        LoginResult resp = registerConfirmAndLogin("privresp3", "privresp3@example.com");
        String postId = createPost(dono);

        // Criar resposta com o pai já removido: a resposta de escrita
        // não traz replyTo nem o prefixo de menção ao autor removido.
        String root = comment(autor, postId, "ja era", null);
        deleteComment(autor, postId, root);
        MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(resp.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"cheguei tarde\",\"parentPublicId\":\"" + root + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.replyTo").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.content").value("cheguei tarde"))
                .andReturn();
        assertThat(created.getResponse().getContentAsString()).doesNotContain("privautor3");
        String reply = JsonPath.read(created.getResponse().getContentAsString(), "$.publicId");

        // Editar resposta cujo pai foi removido depois: idem.
        String root2 = comment(autor, postId, "segunda raiz", null);
        String reply2 = comment(resp, postId, "primeiro texto", root2);
        deleteComment(autor, postId, root2);
        MvcResult edited = mockMvc.perform(put("/posts/" + postId + "/comments/" + reply2)
                        .cookie(resp.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"texto editado\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.replyTo").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.content").value("texto editado"))
                .andReturn();
        assertThat(edited.getResponse().getContentAsString()).doesNotContain("privautor3");
        assertThat(reply).isNotBlank();
    }
}
