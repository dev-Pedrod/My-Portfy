package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #964: a linha "Membro desde" das Configurações lê {@code createdAt}
 * de GET /users/me, mas o {@code UserMeResponse} nunca teve o campo —
 * a condição de renderização era sempre falsa e a linha nunca
 * aparecia. O campo é só da própria conta: as projeções de autor
 * vistas por terceiros seguem sem a data (#925), o que os contratos
 * de feed/post/perfil continuam afirmando.
 */
class MeCreatedAtIntegrationTest extends IntegrationTestSupport {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void meDevolveCreatedAtDaPropriaConta() throws Exception {
        LoginResult eu = registerConfirmAndLogin("c964conta", "c964conta@example.com");
        LocalDateTime createdAt =
                userRepository.findByUsernameIgnoreCase("c964conta").getCreatedAt();

        MvcResult result = mockMvc.perform(get("/users/me").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(body.hasNonNull("createdAt")).isTrue();
        LocalDateTime returned = LocalDateTime.parse(body.get("createdAt").asText());
        assertThat(returned.truncatedTo(ChronoUnit.SECONDS)).isEqualTo(createdAt.truncatedTo(ChronoUnit.SECONDS));
    }
}
