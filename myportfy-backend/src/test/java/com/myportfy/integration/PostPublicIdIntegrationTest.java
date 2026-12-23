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
        long internalId = Long.parseLong(created.getResponse().getContentAsString());

        MvcResult byId = mockMvc.perform(
                        get("/posts/" + internalId).header("Authorization", "Bearer " + session.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId").isString())
                .andReturn();
        JsonNode byIdJson = objectMapper.readTree(byId.getResponse().getContentAsString());
        String publicId = byIdJson.get("publicId").asText();
        assertThat(publicId).isNotBlank();

        MvcResult byPublicId = mockMvc.perform(
                        get("/posts/" + publicId).header("Authorization", "Bearer " + session.token()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode byPublicIdJson = objectMapper.readTree(byPublicId.getResponse().getContentAsString());
        assertThat(byPublicIdJson.get("id").asLong()).isEqualTo(internalId);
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
        long id = Long.parseLong(created.getResponse().getContentAsString());
        MvcResult detail = mockMvc.perform(get("/posts/" + id).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper
                .readTree(detail.getResponse().getContentAsString())
                .get("publicId")
                .asText();
    }
}
