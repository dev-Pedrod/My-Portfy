package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.ExternalAccountCreator;
import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.platform.api.validation.NameValidator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Nome completo na edição de perfil (#983): a régua é a do cadastro
 * ({@code NameValidator}) e só se aplica ao nome ALTERADO. Conta
 * legada com nome fora da régua — gravado pelo login social antes
 * da #983 (ex.: o username {@code cecilia.xavier} como reserva, ou
 * o nome cru do provedor) — edita bio/foto sem ser obrigada a
 * renomear, porque o front sempre envia o nome atual no payload; e
 * nome alterado para fora da régua não entra pela edição.
 */
class ProfileFullNameUpdateIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ExternalAccountCreator accountCreator;

    private LoginResult legada;

    @BeforeEach
    void setUp() throws Exception {
        // Conta legada nasce direto no banco: o cadastro social
        // gravava o nome cru antes da #983.
        User user = new User();
        user.setUsername("cecilia.xavier");
        user.setFullName("cecilia.xavier");
        user.setEmail("cecilia983@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        userRepository.saveAndFlush(user);
        legada = login("cecilia.xavier");
    }

    private ResultActions updateProfile(String json) throws Exception {
        return mockMvc.perform(put("/users/me")
                .cookie(legada.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void edicaoSemTrocarNomeDeContaLegadaSalva() throws Exception {
        // O front sempre manda o nome atual junto (#983): a edição
        // de bio não pode travar na régua nova.
        updateProfile("{\"fullName\":\"cecilia.xavier\",\"username\":\"cecilia.xavier\",\"biography\":\"Nova bio\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("cecilia.xavier"))
                .andExpect(jsonPath("$.biography").value("Nova bio"));
    }

    @Test
    void trocaParaNomeForaDaReguaERecusada() throws Exception {
        // Mesma recusa do cadastro para nome inválido: 422.
        updateProfile("{\"fullName\":\"Cecilia Xavier 2\"}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("NAME_INVALID"));
        updateProfile("{\"fullName\":\"" + "A".repeat(56) + "\"}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("NAME_INVALID"));
        // Nenhuma tentativa gravou: o nome continua o legado.
        mockMvc.perform(get("/users/me").cookie(legada.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("cecilia.xavier"));
    }

    @Test
    void trocaParaNomeValidoSalva() throws Exception {
        updateProfile("{\"fullName\":\"Cecília Xavier\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Cecília Xavier"));
    }

    @Test
    void contaSocialCriadaComNomeForaDaReguaSalvaEdicaoDePerfil() throws Exception {
        // Criação pelo caminho real do login social (#983): o nome
        // do provedor fora da régua (ponto, hífen e dígito) é
        // reescrito na gravação — nunca entra cru.
        User created = accountCreator.createAccount(
                ExternalProvider.GOOGLE,
                new ExternalProfile("provider-983", "Maria P. Pontes-Silva 2", "maria.pontes@example.com", true, null));
        assertThat(created.getFullName()).isEqualTo("Maria P Pontes Silva");
        assertThat(NameValidator.validateName(created.getFullName())).isTrue();

        // Senha só para o login do teste: a conta social nasce sem.
        created.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        userRepository.saveAndFlush(created);
        LoginResult social = login(created.getUsername());

        // E a conta recém-criada salva uma edição qualquer de
        // perfil reenviando o nome atual, como o front faz.
        mockMvc.perform(put("/users/me")
                        .cookie(social.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Maria P Pontes Silva\",\"biography\":\"Nova bio\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Maria P Pontes Silva"))
                .andExpect(jsonPath("$.biography").value("Nova bio"));
    }
}
