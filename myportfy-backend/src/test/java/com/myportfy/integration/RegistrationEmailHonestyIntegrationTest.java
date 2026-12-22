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

import com.myportfy.identity.domain.Gender;
import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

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

    @Test
    void cadastroComEmailEntregavelRetornaTrueSemFotoPadrao() throws Exception {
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
    }

    @Test
    void falhaDeEmailMantem201ComFalseEUsuarioSalvo() throws Exception {
        doThrow(new RuntimeException("provedor fora do ar"))
                .when(emailService)
                .sendAccountConfirmation(any(User.class));

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("maria", "maria@example.com")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.emailConfirmationSent").value(false));

        assertThat(userRepository.findByUsernameIgnoreCase("maria")).isNotNull();
    }

    @Test
    void remetenteDeTesteRetornaFalse() throws Exception {
        when(emailService.canDeliverToAnyRecipient()).thenReturn(false);

        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("maria", "maria@example.com")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.emailConfirmationSent").value(false));
    }

    @Test
    void userGetDtoExpoeGenderDoAutor() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(get("/users/by-username/maria").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].username").value("maria"))
                .andExpect(jsonPath("$.content[0].gender").value("FEMALE"))
                .andExpect(jsonPath("$.content[0].profilePictureURL").doesNotExist());
    }
}
