package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.portfolio.infrastructure.TemplateRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

/**
 * Teto do beacon de visualização do portfólio (#879): bucket
 * próprio portfolio-view por IP — aqui reduzido a 3 para o teste,
 * com H2 próprio para não dividir o balde com outras suítes.
 */
@TestPropertySource(
        properties = {
            "spring.datasource.url=jdbc:h2:mem:portfolioviewdb;DB_CLOSE_DELAY=-1;MODE=PostgreSQL",
            "rate-limit.portfolio-view-per-ip-per-minute=3"
        })
class PortfolioViewRateLimitIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private TemplateRepository templateRepository;

    @Test
    void acimaDoTetoResponde429() throws Exception {
        LoginResult owner = registerConfirmAndLogin("dona", "dona@example.com");
        mockMvc.perform(get("/templates/me").cookie(owner.cookie())).andExpect(status().isOk());
        entityManager.flush();
        entityManager.clear();
        long ownerId = userRepository.findByUsernameIgnoreCase("dona").getId();
        String publicId = templateRepository
                .findByOwnerId(ownerId)
                .orElseThrow()
                .getPublicId()
                .toString();

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/templates/{id}/views", publicId)).andExpect(status().isNoContent());
        }
        mockMvc.perform(post("/templates/{id}/views", publicId)).andExpect(status().isTooManyRequests());
    }
}
