package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #1117: a fila de moderação expunha o id sequencial
 * do caso e do alvo, e as rotas do caso aceitavam o número cru.
 * Agora a fila sai só com publicId (do caso e do alvo), o histórico
 * não carrega id nenhum e as rotas endereçam o caso pelo publicId:
 * número sequencial é 404, como no restante da API.
 */
class ModerationPublicIdIntegrationTest extends IntegrationTestSupport {

    private final ObjectMapper json = new ObjectMapper();

    private LoginResult admin(String username) throws Exception {
        registerUser(username, username + "@example.com");
        confirmAccount(username);
        User adminUser = userRepository.findByUsernameIgnoreCase(username);
        adminUser.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(adminUser);
        entityManager.flush();
        entityManager.clear();
        return login(username);
    }

    private String createPost(LoginResult author) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post denunciavel\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return created.getResponse().getContentAsString();
    }

    private String commentOn(LoginResult who, String postPublicId) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts/" + postPublicId + "/comments")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"comentario alvo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return json.readTree(created.getResponse().getContentAsString())
                .get("publicId")
                .asText();
    }

    private void report(LoginResult who, String targetType, String targetPublicId, String reason) throws Exception {
        mockMvc.perform(post("/reports")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"" + targetType + "\",\"targetPublicId\":\"" + targetPublicId
                                + "\",\"reason\":\"" + reason + "\"}"))
                .andExpect(status().isNoContent());
    }

    private JsonNode queueItems(LoginResult admin) throws Exception {
        MvcResult result = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return json.readTree(result.getResponse().getContentAsString()).get("items");
    }

    private JsonNode itemByTargetType(JsonNode items, String targetType) {
        for (JsonNode item : items) {
            if (targetType.equals(item.get("targetType").asText())) {
                return item;
            }
        }
        throw new AssertionError("sem caso para o alvo " + targetType);
    }

    @Test
    void filaExpoePublicIdsSemIdsSequenciais() throws Exception {
        LoginResult author = registerConfirmAndLogin("p1117autor", "p1117autor@example.com");
        LoginResult reporter = registerConfirmAndLogin("p1117denun", "p1117denun@example.com");
        LoginResult admin = admin("p1117admin");
        String postPublicId = createPost(author);
        String commentPublicId = commentOn(author, postPublicId);
        report(reporter, "POST", postPublicId, "SPAM");
        report(reporter, "COMMENT", commentPublicId, "HATE");

        JsonNode items = queueItems(admin);
        assertThat(items.size()).isEqualTo(2);

        JsonNode postCase = itemByTargetType(items, "POST");
        assertThat(UUID.fromString(postCase.get("publicId").asText())).isNotNull();
        assertThat(postCase.get("targetPublicId").asText()).isEqualTo(postPublicId);
        assertThat(postCase.has("id")).isFalse();
        assertThat(postCase.has("targetId")).isFalse();

        JsonNode commentCase = itemByTargetType(items, "COMMENT");
        assertThat(UUID.fromString(commentCase.get("publicId").asText())).isNotNull();
        assertThat(commentCase.get("targetPublicId").asText()).isEqualTo(commentPublicId);
        assertThat(commentCase.has("id")).isFalse();
        assertThat(commentCase.has("targetId")).isFalse();
    }

    @Test
    void idSequencialNasRotasRetorna404EPublicIdFunciona() throws Exception {
        LoginResult author = registerConfirmAndLogin("p1117autor2", "p1117autor2@example.com");
        LoginResult reporter = registerConfirmAndLogin("p1117denun2", "p1117denun2@example.com");
        LoginResult admin = admin("p1117admin2");
        String postPublicId = createPost(author);
        report(reporter, "POST", postPublicId, "SPAM");

        JsonNode item = queueItems(admin).get(0);
        String casePublicId = item.get("publicId").asText();
        Number sequentialId = (Number) entityManager
                .createNativeQuery("select id from moderation_case")
                .getSingleResult();

        // Número sequencial não endereça mais o caso: 404 no log e
        // nas ações, sem agir sobre o caso.
        mockMvc.perform(get("/moderation/cases/" + sequentialId.longValue() + "/log")
                        .cookie(admin.cookie()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CASE_NOT_FOUND"));
        mockMvc.perform(post("/moderation/cases/" + sequentialId.longValue() + "/dismiss")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"teste\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CASE_NOT_FOUND"));
        // UUID bem formado sem caso também é o mesmo 404.
        mockMvc.perform(post("/moderation/cases/" + UUID.randomUUID() + "/hide")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"teste\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CASE_NOT_FOUND"));

        // O caso segue aberto (as tentativas por número não agiram)
        // e o publicId endereça: descartar funciona e o histórico
        // abre, sem id sequencial nas entradas.
        assertThat(queueItems(admin).size()).isEqualTo(1);
        mockMvc.perform(post("/moderation/cases/" + casePublicId + "/dismiss")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"sem violacao\"}"))
                .andExpect(status().isNoContent());

        MvcResult log = mockMvc.perform(
                        get("/moderation/cases/" + casePublicId + "/log").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode entries = json.readTree(log.getResponse().getContentAsString());
        assertThat(entries.size()).isEqualTo(1);
        assertThat(entries.get(0).get("action").asText()).isEqualTo("DISMISS");
        assertThat(entries.get(0).has("id")).isFalse();
    }
}
