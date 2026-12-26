package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #606: comentários planos — responder nunca cria nível novo
 * (root_id + depth 1), menção real automática ao respondido e
 * notificação única (respondido recebe só COMMENT_REPLY).
 */
class FlatCommentsIntegrationTest extends IntegrationTestSupport {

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

    private String threadBody(LoginResult reader, String postId, String anchorPublicId) throws Exception {
        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments/" + anchorPublicId + "/replies")
                        .param("limit", "50")
                        .cookie(reader.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    // Regressão da #170 — coberto por este teste (auditoria #734).
    @Test
    void responderARespostaViraIrmaNoMesmoFio() throws Exception {
        LoginResult dono = registerConfirmAndLogin("chainautor", "chainautor@example.com");
        LoginResult outra = registerConfirmAndLogin("chainresp", "chainresp@example.com");
        String postId = createPost(dono);

        String root = comment(outra, postId, "raiz", null);
        String propria = comment(outra, postId, "nota propria", root);
        String r1 = comment(dono, postId, "primeira", root);
        String r2 = comment(outra, postId, "segunda", r1);
        String r3 = comment(dono, postId, "terceira", r2);

        PostComment rootEntity =
                commentRepository.findByPublicId(UUID.fromString(root)).orElseThrow();
        assertThat(rootEntity.getRootId()).isEqualTo(rootEntity.getId());
        assertThat(rootEntity.getDepth()).isZero();
        for (String replyId : List.of(propria, r1, r2, r3)) {
            PostComment reply =
                    commentRepository.findByPublicId(UUID.fromString(replyId)).orElseThrow();
            assertThat(reply.getRootId()).isEqualTo(rootEntity.getId());
            assertThat(reply.getDepth()).isEqualTo(1);
        }
        // parent_id continua dizendo quem foi respondido.
        PostComment r3Entity =
                commentRepository.findByPublicId(UUID.fromString(r3)).orElseThrow();
        assertThat(r3Entity.getParent().getPublicId()).isEqualTo(UUID.fromString(r2));

        // O fio inteiro vem plano, na ordem de criação, pedindo por
        // qualquer membro dele — raiz ou resposta.
        for (String anchor : List.of(root, r2)) {
            String body = threadBody(dono, postId, anchor);
            List<String> contents = JsonPath.read(body, "$.items[*].content");
            assertThat(contents)
                    .containsExactly(
                            "raiz",
                            "nota propria",
                            "@chainresp primeira",
                            "@chainautor segunda",
                            "@chainresp terceira");
            assertThat((List<Integer>) JsonPath.read(body, "$.items[*].depth")).containsExactly(0, 1, 1, 1, 1);
        }
    }

    @Test
    void fioPaginadoPorCursorSemRepetir() throws Exception {
        LoginResult dono = registerConfirmAndLogin("pageautor", "pageautor@example.com");
        String postId = createPost(dono);
        String root = comment(dono, postId, "raiz", null);
        for (int i = 0; i < 7; i++) {
            comment(dono, postId, "resposta-" + i, root);
        }

        List<String> seen = new java.util.ArrayList<>();
        String cursor = null;
        for (int page = 0; page < 3; page++) {
            var request = get("/posts/" + postId + "/comments/" + root + "/replies")
                    .param("limit", "3")
                    .cookie(dono.cookie());
            if (cursor != null) request = request.param("cursor", cursor);
            MvcResult result =
                    mockMvc.perform(request).andExpect(status().isOk()).andReturn();
            String body = result.getResponse().getContentAsString();
            seen.addAll(JsonPath.read(body, "$.items[*].content"));
            cursor = JsonPath.read(body, "$.nextCursor");
        }
        assertThat(seen)
                .containsExactly(
                        "raiz",
                        "resposta-0",
                        "resposta-1",
                        "resposta-2",
                        "resposta-3",
                        "resposta-4",
                        "resposta-5",
                        "resposta-6");
        assertThat(cursor).isNull();
    }

    @Test
    void respondidoApagadoMantemRespostaSemExporAutor() throws Exception {
        LoginResult dono = registerConfirmAndLogin("delautor", "delautor@example.com");
        LoginResult respondido = registerConfirmAndLogin("delresp", "delresp@example.com");
        String postId = createPost(dono);
        String root = comment(respondido, postId, "vou apagar", null);
        comment(dono, postId, "ainda falo", root);

        mockMvc.perform(delete("/posts/" + postId + "/comments/" + root).cookie(respondido.cookie()))
                .andExpect(status().isNoContent());

        // A resposta fica, mas nada nela identifica o autor do
        // comentário removido (#634): sem replyTo e sem o prefixo de
        // menção automática no conteúdo exibido.
        mockMvc.perform(get("/posts/" + postId + "/comments/" + root + "/replies")
                        .cookie(dono.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].deleted").value(true))
                .andExpect(jsonPath("$.items[0].author").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[1].content").value("ainda falo"))
                .andExpect(jsonPath("$.items[1].replyTo").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void notificacaoUnicaParaORespondido() throws Exception {
        LoginResult dono = registerConfirmAndLogin("flatdono", "flatdono@example.com");
        LoginResult respondido = registerConfirmAndLogin("flatresp", "flatresp@example.com");
        LoginResult terceiro = registerConfirmAndLogin("flatter", "flatter@example.com");
        LoginResult mencionado = registerConfirmAndLogin("flatmenc", "flatmenc@example.com");
        String postId = createPost(dono);

        String c1 = comment(respondido, postId, "raiz do respondido", null);
        String r1 = comment(terceiro, postId, "concordo", c1);
        String r2 = comment(terceiro, postId, "@flatresp verdade", c1);
        String r3 = comment(terceiro, postId, "@flatmenc olha isso", c1);
        String c2 = comment(dono, postId, "raiz do dono", null);
        String r4 = comment(terceiro, postId, "resposta ao dono", c2);
        String c3 = comment(terceiro, postId, "@flatresp raiz nova", null);

        // Menção automática prefixada uma única vez; menção manual ao
        // respondido não duplica; terceiro mencionado entra no texto.
        String thread = threadBody(dono, postId, c1);
        List<String> contents = JsonPath.read(thread, "$.items[*].content");
        assertThat(contents)
                .containsExactly(
                        "raiz do respondido",
                        "@flatresp concordo",
                        "@flatresp verdade",
                        "@flatresp @flatmenc olha isso");

        // As notificações nascem em listener AFTER_COMMIT: commita a
        // tx do teste para elas existirem e limpa tudo no finally.
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            // Respondido: 3 COMMENT_REPLY (r1, r2, r3) e nenhuma
            // MENTION delas; a única MENTION é a do comentário raiz c3.
            String respBody = notificationsBody(respondido);
            List<String> respTypes = JsonPath.read(respBody, "$.items[*].type");
            assertThat(respTypes)
                    .containsExactlyInAnyOrder("COMMENT_REPLY", "COMMENT_REPLY", "COMMENT_REPLY", "MENTION");
            List<String> mentionComments = new java.util.ArrayList<>();
            List<Object> items = JsonPath.read(respBody, "$.items");
            for (Object item : items) {
                @SuppressWarnings("unchecked")
                java.util.Map<String, Object> map = (java.util.Map<String, Object>) item;
                if ("MENTION".equals(map.get("type"))) mentionComments.add((String) map.get("commentPublicId"));
            }
            assertThat(mentionComments).containsExactly(c3);

            // Terceiro mencionado na resposta recebe MENTION dela.
            String mencBody = notificationsBody(mencionado);
            assertThat((List<String>) JsonPath.read(mencBody, "$.items[*].type"))
                    .containsExactly("MENTION");
            assertThat((List<String>) JsonPath.read(mencBody, "$.items[*].commentPublicId"))
                    .containsExactly(r3);

            // Dono do post: POST_COMMENT dos comentários e respostas
            // alheios (c1, r1, r2, r3, c3) e só COMMENT_REPLY da
            // resposta ao comentário dele (r4) — sem duplicar.
            String donoBody = notificationsBody(dono);
            List<String> donoTypes = JsonPath.read(donoBody, "$.items[*].type");
            assertThat(donoTypes)
                    .containsExactlyInAnyOrder(
                            "POST_COMMENT",
                            "POST_COMMENT",
                            "POST_COMMENT",
                            "POST_COMMENT",
                            "POST_COMMENT",
                            "COMMENT_REPLY");

            // Quem só agiu não recebe nada.
            String tercBody = notificationsBody(terceiro);
            assertThat((List<Object>) JsonPath.read(tercBody, "$.items")).isEmpty();
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from comment_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from post_comments").executeUpdate();
            entityManager.createNativeQuery("delete from _post_categories").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            entityManager
                    .createNativeQuery(
                            "delete from refresh_token where user_id in (select id from _user where username in"
                                    + " ('flatdono','flatresp','flatter','flatmenc'))")
                    .executeUpdate();
            entityManager
                    .createNativeQuery(
                            "delete from _user_roles where _user_id in (select id from _user where username in"
                                    + " ('flatdono','flatresp','flatter','flatmenc'))")
                    .executeUpdate();
            entityManager
                    .createNativeQuery(
                            "delete from _confirmation_token where _user_id in (select id from _user where username in"
                                    + " ('flatdono','flatresp','flatter','flatmenc'))")
                    .executeUpdate();
            entityManager
                    .createNativeQuery(
                            "delete from _user where username in ('flatdono','flatresp','flatter','flatmenc')")
                    .executeUpdate();
            entityManager.flush();
            entityManager.clear();
            TestTransaction.flagForCommit();
            TestTransaction.end();
            TestTransaction.start();
        }
    }

    private String notificationsBody(LoginResult user) throws Exception {
        MvcResult result = mockMvc.perform(
                        get("/notifications").param("limit", "50").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsString();
    }
}
