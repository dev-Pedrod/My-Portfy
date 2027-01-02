package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #803: comentário removido não é exibido, a não ser
 * que tenha respostas vivas (não removidas e não ocultas para quem
 * lê). Raiz olha o fio inteiro; resposta olha quem a respondeu
 * (parent_id). O replyCount conta só respostas vivas.
 */
class RemovedCommentVisibilityIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostCommentRepository commentRepository;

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

    private void hideComment(String commentPublicId) {
        PostComment comment = commentRepository
                .findByPublicId(UUID.fromString(commentPublicId))
                .orElseThrow();
        comment.setHiddenAt(Instant.now());
        commentRepository.save(comment);
    }

    @Test
    void raizRemovidaSemRespostaSomeDaLista() throws Exception {
        LoginResult dono = registerConfirmAndLogin("visdono", "visdono@example.com");
        LoginResult autor = registerConfirmAndLogin("visautor", "visautor@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "vou sumir", null);
        String fico = comment(dono, postId, "fico", null);
        // Reação dá score > 0 à raiz viva: no H2 local a ordenação
        // por relevância ignora score 0 (quirk pré-existente da
        // expressão extract(epoch) — na dev limpa idem; no Postgres
        // do CI o score 0 também entra).
        reactToCommentViaBatch(autor, fico, "\u2764\uFE0F").andExpect(status().isOk());

        deleteComment(autor, postId, root);

        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].content").value("fico"));
    }

    @Test
    void raizRemovidaSemRespostaSomeDaListaPorRelevancia() throws Exception {
        // Mesma régua na ordenação por relevância (a condição de
        // junção é o mesmo fragmento). No H2 local a relevância de
        // comentários já volta vazia na dev limpa (quirk pré-existente
        // do extract(epoch) — CommentRepliesBatch idem); quem valida
        // este método é o CI, no Postgres.
        LoginResult dono = registerConfirmAndLogin("visdono6", "visdono6@example.com");
        LoginResult autor = registerConfirmAndLogin("visautor6", "visautor6@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "vou sumir", null);
        String fico = comment(dono, postId, "fico", null);
        reactToCommentViaBatch(autor, fico, "\u2764\uFE0F").andExpect(status().isOk());

        deleteComment(autor, postId, root);

        mockMvc.perform(get("/posts/" + postId + "/comments")
                        .param("sort", "relevant")
                        .cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].content").value("fico"));
    }

    @Test
    void raizRemovidaComRespostaVivaFicaEContadorSoContaVivas() throws Exception {
        LoginResult dono = registerConfirmAndLogin("visdono2", "visdono2@example.com");
        LoginResult autor = registerConfirmAndLogin("visautor2", "visautor2@example.com");
        LoginResult outra = registerConfirmAndLogin("visoutra2", "visoutra2@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "vou sumir", null);
        comment(outra, postId, "resposta viva", root);
        String respostaApagada = comment(dono, postId, "resposta apagada", root);

        deleteComment(dono, postId, respostaApagada);
        deleteComment(autor, postId, root);

        // O placeholder fica (deleted=true) e o replyCount é 1:
        // a resposta apagada não conta.
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].deleted").value(true))
                .andExpect(jsonPath("$.items[0].replyCount").value(1));
    }

    @Test
    void raizRemovidaComUnicaRespostaTambemRemovidaSome() throws Exception {
        LoginResult dono = registerConfirmAndLogin("visdono3", "visdono3@example.com");
        LoginResult autor = registerConfirmAndLogin("visautor3", "visautor3@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "vou sumir", null);
        String resposta = comment(dono, postId, "tambem vou", root);

        deleteComment(dono, postId, resposta);
        deleteComment(autor, postId, root);

        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void noFioRespostaRemovidaSemQuemRespondaSomeEComRespostaFica() throws Exception {
        LoginResult dono = registerConfirmAndLogin("visdono4", "visdono4@example.com");
        LoginResult autor = registerConfirmAndLogin("visautor4", "visautor4@example.com");
        LoginResult outra = registerConfirmAndLogin("visoutra4", "visoutra4@example.com");
        String postId = createPost(dono);
        String root = comment(dono, postId, "raiz", null);
        String semResposta = comment(autor, postId, "apago e ninguem respondeu", root);
        String comResposta = comment(autor, postId, "apago mas responderam", root);
        comment(outra, postId, "respondi a apagada", comResposta);

        deleteComment(autor, postId, semResposta);
        deleteComment(autor, postId, comResposta);

        // Fio: raiz + a apagada sustentada + a resposta dela = 3.
        // A apagada sem resposta não entra.
        mockMvc.perform(get("/posts/" + postId + "/comments/" + root + "/replies")
                        .cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.items[0].content").value("raiz"))
                .andExpect(jsonPath("$.items[1].deleted").value(true))
                .andExpect(jsonPath("$.items[2].content").value("respondi a apagada"));
    }

    @Test
    void respostaOcultaNaoSustentaPlaceholderParaTerceiroMasSustentaParaOAutorDela() throws Exception {
        LoginResult dono = registerConfirmAndLogin("visdono5", "visdono5@example.com");
        LoginResult autor = registerConfirmAndLogin("visautor5", "visautor5@example.com");
        LoginResult outra = registerConfirmAndLogin("visoutra5", "visoutra5@example.com");
        String postId = createPost(dono);
        String root = comment(autor, postId, "vou sumir", null);
        String resposta = comment(outra, postId, "resposta que sera oculta", root);

        hideComment(resposta);
        deleteComment(autor, postId, root);

        // Para o dono do post, a única resposta está oculta: a raiz
        // removida não tem resposta viva e some.
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
        // Para a autora da resposta oculta, a resposta continua
        // visível (logo, viva): o placeholder da raiz fica.
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(outra.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].deleted").value(true));
    }
}
