package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Visualizações e relevância (#621): impressões em lote contam
 * pessoas únicas, a escada de profundidade mantém o
 * engagement_score por delta, o retorno ao detalhe conta com
 * janela e teto, e o contador respeita a preferência do autor.
 */
class PostViewsIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult viewer;
    private LoginResult third;
    private String postPublicId;
    private long postInternalId;
    private long viewerId;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("autor621", "autor621@example.com");
        viewer = registerConfirmAndLogin("leitor621", "leitor621@example.com");
        third = registerConfirmAndLogin("terceiro621", "terceiro621@example.com");
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        postPublicId = result.getResponse().getContentAsString().trim();
        postInternalId = ((Number) entityManager
                        .createNativeQuery("select id from _post where public_id = :p")
                        .setParameter("p", UUID.fromString(postPublicId))
                        .getSingleResult())
                .longValue();
        viewerId = userRepository.findByUsernameIgnoreCase("leitor621").getId();
    }

    private void impressions(LoginResult who, String... publicIds) throws Exception {
        StringBuilder body = new StringBuilder("{\"postIds\":[");
        for (int i = 0; i < publicIds.length; i++) {
            if (i > 0) body.append(',');
            body.append('"').append(publicIds[i]).append('"');
        }
        body.append("]}");
        mockMvc.perform(post("/posts/impressions")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body.toString()))
                .andExpect(status().isNoContent());
    }

    private int postInt(String column) {
        return ((Number) entityManager
                        .createNativeQuery("select " + column + " from _post where id = :id")
                        .setParameter("id", postInternalId)
                        .getSingleResult())
                .intValue();
    }

    @Test
    void impressoesContamPessoasUnicasENaoDuplicam() throws Exception {
        impressions(viewer, postPublicId);
        impressions(viewer, postPublicId); // repetir não conta de novo
        impressions(third, postPublicId);
        impressions(author, postPublicId); // autor não conta no próprio post
        impressions(viewer, UUID.randomUUID().toString()); // desconhecido: ignorado

        assertEquals(2, postInt("view_count"));

        // Contador visível para terceiro (autor em PUBLIC) e para o autor.
        mockMvc.perform(get("/posts/" + postPublicId).cookie(third.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(2));
        mockMvc.perform(get("/posts/" + postPublicId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(2));
    }

    @Test
    void loteAcimaDoTetoEhRejeitado() throws Exception {
        StringBuilder body = new StringBuilder("{\"postIds\":[");
        for (int i = 0; i < 21; i++) {
            if (i > 0) body.append(',');
            body.append('"').append(UUID.randomUUID()).append('"');
        }
        body.append("]}");
        mockMvc.perform(post("/posts/impressions")
                        .cookie(viewer.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body.toString()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("IMPRESSION_BATCH_INVALID"));
    }

    @Test
    void escadaDeProfundidadeSobeEDescePorDelta() throws Exception {
        // Reagiu: +3.
        mockMvc.perform(put("/posts/" + postPublicId + "/reactions/me")
                        .cookie(viewer.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        assertEquals(3, postInt("engagement_score"));
        assertEquals(1, postInt("view_count")); // quem interage, viu

        // Comentou: +4 (uma vez por pessoa, mesmo com 2 comentários).
        mockMvc.perform(post("/posts/" + postPublicId + "/comments")
                        .cookie(viewer.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Primeiro\"}"))
                .andExpect(status().isCreated());
        MvcResult segundo = mockMvc.perform(post("/posts/" + postPublicId + "/comments")
                        .cookie(viewer.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Segundo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        assertEquals(7, postInt("engagement_score"));

        // Salvou: +5 e favorite_count acompanha.
        mockMvc.perform(put("/posts/" + postPublicId + "/favorite").cookie(viewer.cookie()))
                .andExpect(status().isOk());
        assertEquals(12, postInt("engagement_score"));
        assertEquals(1, postInt("favorite_count"));

        // Desreagiu: -3.
        mockMvc.perform(delete("/posts/" + postPublicId + "/reactions/me").cookie(viewer.cookie()))
                .andExpect(status().isOk());
        assertEquals(9, postInt("engagement_score"));

        // Apagar um comentário mantendo outro: escada não muda.
        String segundoId = new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(segundo.getResponse().getContentAsString())
                .get("publicId")
                .asText();
        mockMvc.perform(delete("/posts/" + postPublicId + "/comments/" + segundoId)
                        .cookie(viewer.cookie()))
                .andExpect(status().isNoContent());
        assertEquals(9, postInt("engagement_score"));

        // Dessalvou: -5.
        mockMvc.perform(delete("/posts/" + postPublicId + "/favorite").cookie(viewer.cookie()))
                .andExpect(status().isOk());
        assertEquals(4, postInt("engagement_score"));
        assertEquals(0, postInt("favorite_count"));
    }

    @Test
    void retornoContaComJanelaETetoDeProfundidade() throws Exception {
        impressions(viewer, postPublicId);
        // Volta a abertura para 11 minutos atrás: fora da janela.
        entityManager
                .createNativeQuery("update post_view set viewed_at = :when where user_id = :u and post_id = :p")
                .setParameter("when", Timestamp.from(Instant.now().minus(11, ChronoUnit.MINUTES)))
                .setParameter("u", viewerId)
                .setParameter("p", postInternalId)
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/posts/" + postPublicId).cookie(viewer.cookie())).andExpect(status().isOk());
        assertEquals(1, postInt("return_count"));
        assertEquals(1, postInt("engagement_score")); // retorno +1

        // Reabrir em seguida não conta (janela de 10 minutos).
        mockMvc.perform(get("/posts/" + postPublicId).cookie(viewer.cookie())).andExpect(status().isOk());
        assertEquals(1, postInt("return_count"));
        assertEquals(1, postInt("engagement_score"));
    }

    @Test
    void contadorRespeitaPreferenciaDoAutor() throws Exception {
        impressions(viewer, postPublicId);
        mockMvc.perform(put("/users/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Autor Teste\",\"viewCountVisibility\":\"ONLY_AUTHOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCountVisibility").value("ONLY_AUTHOR"));

        // Terceiro não recebe mais o contador; o autor continua vendo.
        mockMvc.perform(get("/posts/" + postPublicId).cookie(third.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").doesNotExist());
        mockMvc.perform(get("/posts/" + postPublicId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));
    }

    @Test
    void feedRelevanteMantemPostInteragidoNaFrenteDoGemeo() throws Exception {
        // Segundo post idêntico, do mesmo autor, no mesmo instante.
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post gemeo\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String gemeo = result.getResponse().getContentAsString().trim();

        // O leitor interage com o primeiro; o gêmeo segue intocado.
        mockMvc.perform(put("/posts/" + postPublicId + "/reactions/me")
                        .cookie(viewer.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());

        // #731: interagir é interesse — o fator pessoal do interagido
        // é ×0.8 (rotação leve), e a profundidade que a reação somou
        // o mantém na frente do gêmeo intocado (×1, sem engajamento).
        // Na calibragem antiga (×0.1) ele era enterrado para trás.
        mockMvc.perform(get("/posts").param("sort", "relevant").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].publicId").value(postPublicId))
                .andExpect(jsonPath("$.content[1].publicId").value(gemeo));
    }
}
