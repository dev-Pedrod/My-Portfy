package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Identificador público opaco do post (#474): nasce na criação,
 * vem em toda resposta de post, a leitura pública por ele
 * responde igual à por id interno, e UUID desconhecido é 404.
 */
class PostPublicIdIntegrationTest extends IntegrationTestSupport {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void criacaoExpoePublicIdELeituraPorEleRespondeIgualAPorId() throws Exception {
        LoginResult session = registerConfirmAndLogin("autor-public-id", "autor.public.id@example.com");

        MvcResult created = mockMvc.perform(post("/posts")
                        .header("Authorization", "Bearer " + session.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post opaco\",\"content\":\"<p>conteudo</p>\",\"categoriesId\":[]}"))
                .andExpect(status().isCreated())
                .andReturn();
        // Desde a #569 a criação devolve o próprio publicId.
        String publicId = created.getResponse().getContentAsString();
        assertThat(publicId).isNotBlank();

        Number internalId = (Number) entityManager
                .createNativeQuery("select id from _post where public_id = :p")
                .setParameter("p", java.util.UUID.fromString(publicId))
                .getSingleResult();

        MvcResult byId = mockMvc.perform(
                        get("/posts/" + internalId.longValue()).header("Authorization", "Bearer " + session.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId").value(publicId))
                .andReturn();

        MvcResult byPublicId = mockMvc.perform(
                        get("/posts/" + publicId).header("Authorization", "Bearer " + session.token()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode byPublicIdJson = objectMapper.readTree(byPublicId.getResponse().getContentAsString());
        // O id sequencial não sai mais da API (#569).
        assertThat(byPublicIdJson.get("id")).isNull();
        assertThat(byPublicIdJson.get("title").asText()).isEqualTo("Post opaco");
        assertThat(byPublicIdJson.get("publicId").asText()).isEqualTo(publicId);
    }

    @Test
    void publicIdsSaoDistintosEntrePostsEUuidDesconhecidoDa404() throws Exception {
        LoginResult session = registerConfirmAndLogin("autor-pub-id-2", "autor.pub.id.2@example.com");

        String first = createAndReadPublicId(session.token(), "Primeiro");
        String second = createAndReadPublicId(session.token(), "Segundo");
        assertThat(first).isNotEqualTo(second);

        mockMvc.perform(get("/posts/123e4567-e89b-12d3-a456-426614174000")
                        .header("Authorization", "Bearer " + session.token()))
                .andExpect(status().isNotFound());
    }

    private String createAndReadPublicId(String token, String title) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"<p>x</p>\",\"categoriesId\":[]}"))
                .andExpect(status().isCreated())
                .andReturn();
        String id = created.getResponse().getContentAsString();
        MvcResult detail = mockMvc.perform(get("/posts/" + id).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper
                .readTree(detail.getResponse().getContentAsString())
                .get("publicId")
                .asText();
    }
}
