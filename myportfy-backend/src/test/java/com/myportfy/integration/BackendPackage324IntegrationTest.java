package com.myportfy.integration;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.application.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** Pacote backend (#324): findMine com teto no banco e restore. */
class BackendPackage324IntegrationTest extends IntegrationTestSupport {

    @Autowired
    private UserService userService;

    @Test
    void findMineLimita50EBuscaNoBanco() throws Exception {
        LoginResult user = registerConfirmAndLogin("mineuser", "mineuser@example.com");
        long userId = userRepository.findByUsernameIgnoreCase("mineuser").getId();
        for (int i = 0; i < 55; i++) {
            entityManager
                    .createNativeQuery("insert into _post (title, content, user_id,"
                            + " comment_count, reaction_count, public_id)"
                            + " values (?1, 'texto', ?2, 0, 0, random_uuid())")
                    .setParameter(1, "post numero " + i)
                    .setParameter(2, userId)
                    .executeUpdate();
        }
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/posts/mine").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(50)));
        mockMvc.perform(get("/posts/mine").param("search", "numero 54").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].title").value("post numero 54"));
    }
}
