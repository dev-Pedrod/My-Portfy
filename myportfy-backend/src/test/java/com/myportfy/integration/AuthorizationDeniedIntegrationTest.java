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

        // Superfície só de ADMIN pós-#750: a fila de moderação (a
        // leitura de e-mails saiu com a tabela _email). A negação é a
        // do próprio módulo, no formato de erro padrão da API.
        mockMvc.perform(get("/moderation/cases").cookie(login.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MODERATION_FORBIDDEN"))
                .andExpect(jsonPath("$.message").value("A fila de moderação é só para administradores."));

        assertThat(output).doesNotContain("Unexpected error");
        assertThat(output).doesNotContain("AuthorizationDeniedException");
    }
}
