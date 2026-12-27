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
 * Troca de username na edição de perfil (#959): a régua é a do
 * cadastro ({@code NameValidator}) e só se aplica ao username
 * ALTERADO. Conta legada com username de 2 caracteres — que o
 * cadastro atual não cria mais, mas o login social pode criar —
 * edita nome/bio sem ser obrigada a renomear, porque o front sempre
 * envia o username atual no payload; e formato que o cadastro
 * recusa ({@code a..b}, {@code .abc}, {@code abc.}, mais de 16)
 * não entra pela edição.
 */
class ProfileUsernameUpdateIntegrationTest extends IntegrationTestSupport {

    private LoginResult legado;

    @BeforeEach
    void setUp() throws Exception {
        // Conta legada nasce direto no banco: o cadastro comum
        // recusa username de 2 caracteres desde a #944.
        User user = new User();
        user.setUsername("ab");
        user.setFullName("Legado Silva");
        user.setEmail("legado959@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        userRepository.saveAndFlush(user);
        legado = login("ab");
    }

    private ResultActions updateProfile(String json) throws Exception {
        return mockMvc.perform(put("/users/me")
                .cookie(legado.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void edicaoSemTrocarUsernameDeContaLegadaSalva() throws Exception {
        // O front sempre manda o username atual junto (#959): a
        // edição de nome/bio não pode travar na régua nova.
        updateProfile("{\"fullName\":\"Legado Editado\",\"username\":\"ab\",\"biography\":\"Nova bio\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ab"))
                .andExpect(jsonPath("$.fullName").value("Legado Editado"))
                .andExpect(jsonPath("$.biography").value("Nova bio"));

        // Só a caixa diferente também é "inalterado": salva e o
        // username gravado não muda.
        updateProfile("{\"fullName\":\"Legado Editado\",\"username\":\"AB\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ab"));
    }

    @Test
    void trocaParaFormatoQueOCadastroRecusaERecusada() throws Exception {
        // Mesma recusa do cadastro para formato inválido: 422.
        for (String invalido : new String[] {"a..b", ".abc", "abc.", "abcdefghijklmnopq"}) {
            updateProfile("{\"fullName\":\"Legado Silva\",\"username\":\"" + invalido + "\"}")
                    .andExpect(status().isUnprocessableEntity())
                    .andExpect(jsonPath("$.code").value("USERNAME_INVALID"));
        }
        // Nenhuma tentativa gravou: o username continua o legado.
        mockMvc.perform(get("/users/me").cookie(legado.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ab"));
    }

    @Test
    void trocaParaUsernameReservadoContinuaRecusada() throws Exception {
        // Comportamento preservado: reservado responde como ocupado.
        updateProfile("{\"fullName\":\"Legado Silva\",\"username\":\"feed\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("USERNAME_TAKEN"));
    }

    @Test
    void trocaValidaSalva() throws Exception {
        updateProfile("{\"fullName\":\"Legado Silva\",\"username\":\"legado.novo\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("legado.novo"));
        mockMvc.perform(get("/users/me").cookie(legado.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("legado.novo"));
    }
}
