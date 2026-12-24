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
        mockMvc.perform(get("/posts").param("size", "10000").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(50));
    }
}
