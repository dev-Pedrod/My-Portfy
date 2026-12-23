package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/**
 * Usuário comum em endpoint de ADMIN ({@code @PreAuthorize}) recebe 403
 * no corpo padrão de erro — não 500 com stack trace no log (#100).
 * O veículo é a consulta ADMIN de e-mails; a escrita de categorias,
 * que era o veículo original, foi removida na #500.
 */
@ExtendWith(OutputCaptureExtension.class)
class AuthorizationDeniedIntegrationTest extends IntegrationTestSupport {

    @Test
    void usuarioComumEmEndpointAdminRecebe403PadraoSemStackTrace(CapturedOutput output) throws Exception {
        var login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(get("/emails").cookie(login.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.statusCode").value(403))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"))
                .andExpect(jsonPath("$.message").value("Você não tem permissão para realizar esta ação."))
                .andExpect(jsonPath("$.path").value("/emails"));

        assertThat(output).contains("Access denied on GET \\/emails");
        assertThat(output).doesNotContain("Unexpected error");
        assertThat(output).doesNotContain("AuthorizationDeniedException");
    }
}
