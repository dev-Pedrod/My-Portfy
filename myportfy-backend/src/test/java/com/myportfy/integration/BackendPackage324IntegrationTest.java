package com.myportfy.integration;

import com.myportfy.identity.application.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Pacote backend (#324): findMine com teto no banco e restore. */
class BackendPackage324IntegrationTest extends IntegrationTestSupport {

    @Autowired
    private UserService userService;

    @Test
    void findMineLimita50EBuscaNoBanco() throws Exception {
        LoginResult user = registerConfirmAndLogin(
                "mineuser", "mineuser@example.com");
        long userId = userRepository
                .findByUsernameIgnoreCase("mineuser").getId();
        for (int i = 0; i < 55; i++) {
            entityManager.createNativeQuery(
                            "insert into _post (title, content, user_id,"
                                    + " comment_count, reaction_count)"
                                    + " values (?1, 'texto', ?2, 0, 0)")
                    .setParameter(1, "post numero " + i)
                    .setParameter(2, userId)
                    .executeUpdate();
        }
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/posts/mine").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(50)));
        mockMvc.perform(get("/posts/mine").param("search", "numero 54")
                        .cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].title")
                        .value("post numero 54"));
    }

    @Test
    void reativarNaoRessuscitaContaAnonimizada() throws Exception {
        registerUser("goneuser", "goneuser@example.com");
        confirmAccount("goneuser");
        long id = userRepository
                .findByUsernameIgnoreCase("goneuser").getId();
        entityManager.createNativeQuery(
                        "update _user set username = ?1, email = ?2,"
                                + " disabled_at = current_timestamp"
                                + " where id = ?3")
                .setParameter(1, "deleted-" + id)
                .setParameter(2, "deleted-" + id + "@invalid.local")
                .setParameter(3, id)
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();

        userService.reactivateUser("deleted-" + id + "@invalid.local");

        entityManager.clear();
        Number disabled = (Number) entityManager.createNativeQuery(
                        "select count(*) from _user where id = ?1"
                                + " and disabled_at is not null")
                .setParameter(1, id).getSingleResult();
        assertThat(disabled.longValue()).isEqualTo(1);
    }
}
