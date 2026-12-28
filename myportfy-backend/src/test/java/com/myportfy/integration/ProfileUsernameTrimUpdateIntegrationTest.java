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
 * Username reenviado com espaços na edição de perfil (#984): a
 * comparação "mudou?" do {@code ProfileUpdater} usava o valor cru,
 * enquanto a validação e a busca de unicidade aparam — reenviar o
 * PRÓPRIO username com espaços nas pontas entrava no bloco de troca
 * e a unicidade encontrava a própria linha, respondendo 409
 * {@code USERNAME_TAKEN} para quem não trocou nada. A comparação
 * passa a usar o mesmo valor aparado das outras duas checagens:
 * o próprio nome com espaços é "inalterado" e salva; o de OUTRA
 * conta, com ou sem espaços, continua 409.
 */
class ProfileUsernameTrimUpdateIntegrationTest extends IntegrationTestSupport {

    private LoginResult cecilia;

    @BeforeEach
    void setUp() throws Exception {
        saveUser("cecilia.xavier", "cecilia984@example.com");
        saveUser("outro.user", "outro984@example.com");
        cecilia = login("cecilia.xavier");
    }

    private void saveUser(String username, String email) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(email);
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        userRepository.saveAndFlush(user);
    }

    private ResultActions updateProfile(String json) throws Exception {
        return mockMvc.perform(put("/users/me")
                .cookie(cecilia.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void reenviarProprioUsernameComEspacosSalvaSemTrocar() throws Exception {
        // O defeito da #984: 409 USERNAME_TAKEN sem a correção.
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"username\":\" cecilia.xavier \",\"biography\":\"Nova bio\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("cecilia.xavier"))
                .andExpect(jsonPath("$.biography").value("Nova bio"));

        // Espaços + caixa diferente também é "inalterado": salva e o
        // username gravado não muda.
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"username\":\" CECILIA.XAVIER \"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("cecilia.xavier"));

        mockMvc.perform(get("/users/me").cookie(cecilia.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("cecilia.xavier"));
    }

    @Test
    void usernameDeOutraContaComEspacosSegueRecusado() throws Exception {
        // Sem afrouxar a régua: o nome de outra conta, mesmo com
        // espaços nas pontas, continua 409 USERNAME_TAKEN.
        updateProfile("{\"fullName\":\"Cecilia Xavier\",\"username\":\" outro.user \"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("USERNAME_TAKEN"));

        mockMvc.perform(get("/users/me").cookie(cecilia.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("cecilia.xavier"));
    }
}
