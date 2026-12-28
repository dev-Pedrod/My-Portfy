package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.ResultActions;

/**
 * E-mail reenviado com espaços na edição de perfil (#997): a
 * comparação "mudou?" do {@code ProfileUpdater} usava o valor cru,
 * enquanto a unicidade e a gravação aparam — e o {@code @Email} do
 * DTO barrava o próprio e-mail com espaços antes do serviço. A
 * comparação passa a usar o mesmo valor aparado das outras
 * checagens e a régua de formato migra para o caso de uso, aplicada
 * só ao e-mail ALTERADO (via {@code EmailValidator}, a constraint
 * {@code @Email} do cadastro): o próprio e-mail com espaços é
 * "inalterado" e salva; o de OUTRA conta, com ou sem espaços,
 * continua 409; e-mail novo inválido continua recusado, agora 422
 * {@code EMAIL_INVALID}. As contas do cenário têm e-mail NÃO
 * confirmado — o confirmado é imutável e nem chegaria à troca.
 */
class ProfileEmailTrimUpdateIntegrationTest extends IntegrationTestSupport {

    private LoginResult cecilia;

    @BeforeEach
    void setUp() throws Exception {
        saveUser("cecilia.xavier", "cecilia997@example.com");
        saveUser("outro.user", "outro997@example.com");
        cecilia = login("cecilia.xavier");
    }

    private void saveUser(String username, String email) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(email);
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(false);
        userRepository.saveAndFlush(user);
    }

    private ResultActions updateProfile(String json) throws Exception {
        return mockMvc.perform(put("/users/me")
                .cookie(cecilia.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void reenviarProprioEmailComEspacosSalvaSemTrocar() throws Exception {
        // O defeito da #997: 400 do @Email do DTO sem a correção.
        updateProfile(
                        "{\"fullName\":\"Cecilia Xavier\",\"email\":\" cecilia997@example.com \",\"biography\":\"Nova bio\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("cecilia997@example.com"))
                .andExpect(jsonPath("$.biography").value("Nova bio"));

        // Espaços + caixa diferente também é "inalterado": salva e o
        // e-mail gravado não muda.
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"email\":\" CECILIA997@EXAMPLE.COM \"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("cecilia997@example.com"));

        mockMvc.perform(get("/users/me").cookie(cecilia.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("cecilia997@example.com"));
    }

    @Test
    void emailDeOutraContaComEspacosSegueRecusado() throws Exception {
        // Sem afrouxar a régua: o e-mail de outra conta, mesmo com
        // espaços nas pontas, continua 409 EMAIL_TAKEN.
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"email\":\" outro997@example.com \"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));

        mockMvc.perform(get("/users/me").cookie(cecilia.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("cecilia997@example.com"));
    }

    @Test
    void emailNovoInvalidoSegueRecusado() throws Exception {
        // A régua de formato não afrouxou: e-mail novo inválido é
        // recusado pelo caso de uso, 422 EMAIL_INVALID com a mesma
        // mensagem do @Email antigo.
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"email\":\"email-invalido\"}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("EMAIL_INVALID"))
                .andExpect(jsonPath("$.message").value("Informe um e-mail válido."));

        // Só espaços apara para vazio — que o @Email do DTO
        // recusava e o caso de uso segue recusando (a constraint,
        // sozinha, aceita vazio; o cadastro o barra no @NotBlank).
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"email\":\"   \"}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("EMAIL_INVALID"));

        mockMvc.perform(get("/users/me").cookie(cecilia.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("cecilia997@example.com"));
    }
}
