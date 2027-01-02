package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

/**
 * Teto do endpoint de disponibilidade (#588): público e barato de
 * chamar em laço, então 30/min por IP — aqui reduzido a 3 para o
 * teste, com H2 próprio para não dividir o balde com outras suítes.
 */
@TestPropertySource(
        properties = {
            "spring.datasource.url=jdbc:h2:mem:useravaildb;DB_CLOSE_DELAY=-1",
            "rate-limit.username-availability-per-ip-per-minute=3"
        })
class UsernameAvailabilityRateLimitIntegrationTest extends IntegrationTestSupport {

    @Test
    void acimaDoTetoResponde429() throws Exception {
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(get("/users/username-availability").param("username", "nome-" + i))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(get("/users/username-availability").param("username", "nome-extra"))
                .andExpect(status().isTooManyRequests());
    }
}
