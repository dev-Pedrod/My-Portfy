package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

class LegacyPostListsRemovedTest extends IntegrationTestSupport {

    @Test
    void listagensLegadasNaoExistemEFeedTemTeto() throws Exception {
        var login = registerConfirmAndLogin("legado", "legado@example.com");
        mockMvc.perform(get("/posts/by-title/x").cookie(login.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/by-author/1").cookie(login.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/by-content/x").cookie(login.cookie())).andExpect(status().isNotFound());
        // Teto de 50 por página mesmo pedindo 10000; a resposta é só
        // content + nextCursor, sem os campos do Page (#613).
        mockMvc.perform(get("/posts").param("size", "10000").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content.length()").value(org.hamcrest.Matchers.lessThanOrEqualTo(50)))
                .andExpect(jsonPath("$.size").doesNotExist())
                .andExpect(jsonPath("$.numberOfElements").doesNotExist())
                .andExpect(jsonPath("$.first").doesNotExist())
                .andExpect(jsonPath("$.last").doesNotExist())
                .andExpect(jsonPath("$.empty").doesNotExist());
    }
}
