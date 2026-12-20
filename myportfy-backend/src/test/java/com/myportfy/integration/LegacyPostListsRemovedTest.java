package com.myportfy.integration;

import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LegacyPostListsRemovedTest extends IntegrationTestSupport {

    @Test
    void listagensLegadasNaoExistemEFeedTemTeto() throws Exception {
        mockMvc.perform(get("/posts/by-title/x")).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/by-author/1")).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/by-content/x")).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts").param("size", "10000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(50));
    }
}
