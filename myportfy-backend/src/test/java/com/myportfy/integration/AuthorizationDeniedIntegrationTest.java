package com.myportfy.integration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Usuário comum em endpoint de ADMIN ({@code @PreAuthorize}) recebe 403
 * no corpo padrão de erro — não 500 com stack trace no log (#100).
 */
@ExtendWith(OutputCaptureExtension.class)
class AuthorizationDeniedIntegrationTest extends IntegrationTestSupport {

    @Test
    void usuarioComumCriandoCategoriaRecebe403PadraoSemStackTrace(CapturedOutput output)
            throws Exception {
        var login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(post("/categories")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Nova categoria\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.statusCode").value(403))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"))
                .andExpect(jsonPath("$.message")
                        .value("Você não tem permissão para realizar esta ação."))
                .andExpect(jsonPath("$.path").value("/categories"));

        assertThat(output).contains("Access denied on POST \\/categories");
        assertThat(output).doesNotContain("Unexpected error");
        assertThat(output).doesNotContain("AuthorizationDeniedException");
    }
}
