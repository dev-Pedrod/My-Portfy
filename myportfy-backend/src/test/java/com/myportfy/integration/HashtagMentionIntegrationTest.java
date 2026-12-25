package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

class HashtagMentionIntegrationTest extends IntegrationTestSupport {

    @Autowired
    CategoryRepository categories;

    // Regressão da #188 — coberto por este teste (auditoria #734).
    @Test
    void hashtagVinculaCategoriaEMencaoNotifica() throws Exception {
        Category tecnologia = new Category("Tecnologia");
        tecnologia.setCreatedAt(LocalDateTime.now());
        categories.saveAndFlush(tecnologia);
        LoginResult author = registerConfirmAndLogin("autora3", "autora3@example.com");
        LoginResult mentioned = registerConfirmAndLogin("mencionada", "mencionada@example.com");

        MvcResult created = mockMvc.perform(
                        post("/posts")
                                .cookie(author.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"title\":\"Oi\",\"content\":\"rich:v1:<p>Oi @mencionada #Tecnologia #Inventada</p>\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories.length()").value(1))
                .andExpect(jsonPath("$.categories[0].name").value("Tecnologia"));

        mockMvc.perform(get("/users/suggestions").param("q", "menc").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value("mencionada"));

        // Reeditar com a mesma menção não duplica a notificação.
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Oi\",\"content\":\"rich:v1:<p>Oi @mencionada #Tecnologia</p>\"}"))
                .andExpect(status().isOk());

        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            mockMvc.perform(get("/notifications").cookie(mentioned.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[0].type").value("MENTION"))
                    .andExpect(jsonPath("$.items[0].postPublicId").isString())
                    .andExpect(jsonPath("$.items.length()").value(1));
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from _post_categories").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            entityManager.createNativeQuery("delete from _category").executeUpdate();
            entityManager.createNativeQuery("delete from _confirmation_token").executeUpdate();
            entityManager.createNativeQuery("delete from _user_roles").executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user where username in ('autora3','mencionada')")
                    .executeUpdate();
            TestTransaction.flagForCommit();
            TestTransaction.end();
            TestTransaction.start();
        }
    }
}
