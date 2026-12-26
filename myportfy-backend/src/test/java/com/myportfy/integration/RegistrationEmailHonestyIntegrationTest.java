package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cadastro honesto: 201 sempre que a conta é criada, com
 * emailConfirmationSent dizendo se o e-mail saiu de verdade; sem foto
 * padrão fixa e com gender exposto no DTO público.
 */
class RegistrationEmailHonestyIntegrationTest extends IntegrationTestSupport {

    private String body(String username, String email) {
        return """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """
                .formatted(email, username, PASSWORD, PASSWORD);
    }

    // Os três testes de POST /users rodam NOT_SUPPORTED: o listener de
    // confirmação é AFTER_COMMIT com fallback sem transação (P1 da
    // rodada 2) e a flag emailConfirmationSent só reflete o envio real
    // sem a transação de teste aberta — em produção o cadastro por
    // senha não tem transação ambiente. Limpeza manual no finally.
    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cadastroComEmailEntregavelRetornaTrueSemFotoPadrao() throws Exception {
        try {
            when(emailService.canDeliverToAnyRecipient()).thenReturn(true);

            mockMvc.perform(post("/users")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("maria", "maria@example.com")))
                    .andExpect(status().isCreated())
                    .andExpect(header().exists("Location"))
                    .andExpect(jsonPath("$.emailConfirmationSent").value(true));

            User saved = userRepository.findByUsernameIgnoreCase("maria");
            assertThat(saved).isNotNull();
            assertThat(saved.getGender()).isEqualTo(Gender.FEMALE);
            assertThat(saved.getProfilePictureURL()).isNull();
        } finally {
            deleteMaria();
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void falhaDeEmailMantem201ComFalseEUsuarioSalvo() throws Exception {
        try {
            doThrow(new RuntimeException("provedor fora do ar"))
                    .when(emailService)
                    .sendAccountConfirmation(any(User.class));

            mockMvc.perform(post("/users")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("maria", "maria@example.com")))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.emailConfirmationSent").value(false));

            assertThat(userRepository.findByUsernameIgnoreCase("maria")).isNotNull();
        } finally {
            deleteMaria();
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void remetenteDeTesteRetornaFalse() throws Exception {
        try {
            when(emailService.canDeliverToAnyRecipient()).thenReturn(false);

            mockMvc.perform(post("/users")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("maria", "maria@example.com")))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.emailConfirmationSent").value(false));
        } finally {
            deleteMaria();
        }
    }

    private void deleteMaria() {
        User saved = userRepository.findByUsernameIgnoreCase("maria");
        if (saved != null) {
            userRepository.delete(saved);
        }
    }

    @Test
    void userGetDtoExpoeGenderDoAutor() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        // Superfície viva (#751): o DTO do perfil público expõe o
        // gênero do autor; a foto só aparece quando existe.
        mockMvc.perform(get("/users/maria/profile").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("maria"))
                .andExpect(jsonPath("$.gender").value("FEMALE"))
                .andExpect(jsonPath("$.profilePictureURL").doesNotExist());
    }
}
