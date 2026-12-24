package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Leitura autenticada exige e-mail confirmado (#600): o gate de
 * confirmação que já cobria as escritas passa a cobrir também as
 * leituras de conteúdo. A conta não confirmada mantém o que precisa
 * para se confirmar e sair: {@code GET /users/me} e o logout; o
 * detalhe público da publicação segue público para qualquer um.
 */
class UnconfirmedEmailReadGateIntegrationTest extends IntegrationTestSupport {

    @Test
    void naoConfirmadoNaoLeConteudoMasConfirmaELe() throws Exception {
        LoginResult author = registerConfirmAndLogin("autorleitura", "autorleitura@example.com");
        MvcResult postResult = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do gate\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postPublicId = postResult.getResponse().getContentAsString();

        registerUser("leitorcru", "leitorcru@example.com");
        LoginResult unconfirmed = login("leitorcru");

        // Leituras de conteúdo: 403 EMAIL_NOT_CONFIRMED.
        mockMvc.perform(get("/posts").cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(get("/users/autorleitura/profile").cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(get("/posts/" + postPublicId + "/comments").cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(get("/categories").cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(get("/search").param("q", "gate").cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));

        // O que a conta não confirmada precisa segue liberado: a
        // própria conta, a leitura de usuário pelo publicId (o
        // bootstrap da sessão no front) e o detalhe público.
        mockMvc.perform(get("/users/me").cookie(unconfirmed.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/users/" + author.userId()).cookie(unconfirmed.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/" + postPublicId).cookie(unconfirmed.cookie()))
                .andExpect(status().isOk());

        // Confirmar clicando no link COM a sessão aberta renova o
        // access token na resposta: a leitura libera na hora, sem
        // relogar — é a jornada real de quem se cadastra e confirma.
        User reader = userRepository.findByUsernameIgnoreCase("leitorcru");
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(20), reader, TokenPurpose.ACCOUNT_CONFIRMATION));
        // O enableUser é UPDATE em massa: sem limpar o contexto, a
        // entidade já carregada neste teste esconderia o estado novo
        // da reemissão de token dentro da confirmação.
        entityManager.flush();
        entityManager.clear();
        MvcResult confirmResult = mockMvc.perform(
                        get("/users/confirm-account").param("token", token).cookie(unconfirmed.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        entityManager.flush();
        entityManager.clear();
        Cookie renewed = confirmResult.getResponse().getCookie("myportfy_token");
        org.assertj.core.api.Assertions.assertThat(renewed).isNotNull();
        mockMvc.perform(get("/posts").cookie(renewed)).andExpect(status().isOk());

        // Confirmou, entrou de novo: lê tudo.
        LoginResult confirmed = login("leitorcru");
        mockMvc.perform(get("/posts").cookie(confirmed.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/users/autorleitura/profile").cookie(confirmed.cookie()))
                .andExpect(status().isOk());
    }
}
