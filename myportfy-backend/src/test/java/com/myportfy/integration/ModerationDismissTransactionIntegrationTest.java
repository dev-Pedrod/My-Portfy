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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Regressão da #510 (auditoria #734): {@code ModerationCases.dismiss()}
 * executava escritas anotado com {@code @Transactional(readOnly = true)}.
 * Fora da transação da base de propósito: dentro dela, a sessão de
 * leitura/escrita do teste mascara o readOnly do método, como mascarou
 * antes. Aqui cada chamada comete na própria transação e a releitura
 * confere o que persistiu de verdade.
 */
class ModerationDismissTransactionIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final ObjectMapper json = new ObjectMapper();

    private void cleanup(long... userIds) {
        for (long userId : userIds) {
            var caseIds = jdbcTemplate.queryForList(
                    "select case_id from content_report where reporter_id = ?", Long.class, userId);
            for (Long caseId : caseIds) {
                if (caseId != null) {
                    jdbcTemplate.update("delete from moderation_log where case_id = ?", caseId);
                }
            }
            jdbcTemplate.update("delete from content_report where reporter_id = ?", userId);
            for (Long caseId : caseIds) {
                if (caseId != null) {
                    jdbcTemplate.update("delete from moderation_case where id = ?", caseId);
                }
            }
            jdbcTemplate.update("delete from reporter_reputation where user_id = ?", userId);
            jdbcTemplate.update(
                    "delete from _post_categories where posts_id in (select id from _post where user_id = ?)", userId);
            jdbcTemplate.update(
                    "delete from post_image where post_id in (select id from _post where user_id = ?)", userId);
            jdbcTemplate.update(
                    "delete from notifications where post_id in (select id from _post where user_id = ?)", userId);
            jdbcTemplate.update("delete from _post where user_id = ?", userId);
            jdbcTemplate.update("delete from refresh_token where user_id = ?", userId);
            jdbcTemplate.update("delete from _confirmation_token where _user_id = ?", userId);
            jdbcTemplate.update("delete from _user_roles where _user_id = ?", userId);
            jdbcTemplate.update("delete from _user where id = ?", userId);
        }
    }

    private long createUser(String username, boolean admin) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        if (admin) {
            user.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        }
        return userRepository.saveAndFlush(user).getId();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void descartarPersisteResolucaoDesocultaEConfianca() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        // Criação direta, sem os helpers da base: confirmAccount usa o
        // EntityManager compartilhado, que exige a transação que este
        // teste desliga de propósito.
        createUser("a510-" + suffix, false);
        createUser("r510-" + suffix, false);
        createUser("adm510-" + suffix, true);
        LoginResult author = login("a510-" + suffix);
        LoginResult reporter = login("r510-" + suffix);
        LoginResult admin = login("adm510-" + suffix);
        long reporterId =
                userRepository.findByUsernameIgnoreCase("r510-" + suffix).getId();
        long authorId =
                userRepository.findByUsernameIgnoreCase("a510-" + suffix).getId();
        long adminId =
                userRepository.findByUsernameIgnoreCase("adm510-" + suffix).getId();
        try {
            MvcResult created = mockMvc.perform(post("/posts")
                            .cookie(author.cookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"title\":\"Post do descarte transacional\",\"content\":\"Conteudo\"}"))
                    .andExpect(status().isCreated())
                    .andReturn();
            String postId = created.getResponse().getContentAsString();

            mockMvc.perform(post("/reports")
                            .cookie(reporter.cookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"targetType\":\"POST\",\"targetPublicId\":\"" + postId
                                    + "\",\"reason\":\"OTHER\",\"details\":\"detalhe\"}"))
                    .andExpect(status().isNoContent());

            MvcResult queueResult = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                    .andExpect(status().isOk())
                    .andReturn();
            JsonNode items = json.readTree(queueResult.getResponse().getContentAsString())
                    .get("items");
            assertThat(items.size()).isEqualTo(1);
            String casePublicId = items.get(0).get("publicId").asText();

            mockMvc.perform(post("/moderation/cases/" + casePublicId + "/dismiss")
                            .cookie(admin.cookie()))
                    .andExpect(status().isNoContent());

            // Releitura fora de qualquer transação do teste: o que o
            // descarte gravou tem que ter persistido — caso resolvido
            // (some da fila), post visível e confiança do denunciante
            // reduzida.
            MvcResult afterResult = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                    .andExpect(status().isOk())
                    .andReturn();
            assertThat(json.readTree(afterResult.getResponse().getContentAsString())
                            .get("items")
                            .size())
                    .isZero();
            mockMvc.perform(get("/posts/" + postId))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.hidden").value(false));
            Double trust = jdbcTemplate.queryForObject(
                    "select trust_score from reporter_reputation where user_id = ?", Double.class, reporterId);
            assertThat(trust).isNotNull();
            assertThat(trust.doubleValue()).isLessThan(0.5);
        } finally {
            cleanup(reporterId, authorId, adminId);
        }
    }
}
