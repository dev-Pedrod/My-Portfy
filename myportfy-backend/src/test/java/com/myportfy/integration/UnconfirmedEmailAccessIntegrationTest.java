package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Conta sem e-mail confirmado NAVEGA, só não escreve (#1057,
 * revisão da decisão de 2026-12-23/#600): a leitura autenticada
 * (feed, perfil alheio e o próprio, post, comentários, buscas,
 * categorias, notificações) responde 200 sem confirmação — o
 * filtro que barrava a leitura saiu — e TODA escrita segue
 * 403 {@code EMAIL_NOT_CONFIRMED} (postar, comentar, reagir,
 * seguir, foto de perfil, edição de perfil). A exceção é a troca
 * de e-mail, coberta pelo {@code EmailChangeIntegrationTest}.
 * Regressão da #1057: sem esta cobertura, o paredão da #600/#1052
 * volta sem ninguém perceber.
 */
class UnconfirmedEmailAccessIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Test
    void naoConfirmadoLeTudoMasNaoEscreve() throws Exception {
        registerConfirmAndLogin("autorleitura", "autorleitura@example.com");
        User author = userRepository.findByUsernameIgnoreCase("autorleitura");
        Post post = new Post();
        post.setTitle("Post do autor");
        post.setContent("Conteúdo do post do autor");
        post.setAuthor(author);
        post.setCreatedAt(LocalDateTime.now());
        String postId = postRepository.saveAndFlush(post).getPublicId().toString();

        registerUser("leitorcru", "leitorcru@example.com");
        LoginResult unconfirmed = login("leitorcru");

        // Leituras: tudo 200 sem confirmação, e o feed traz o
        // conteúdo de verdade (não uma lista vazia).
        mockMvc.perform(get("/posts").cookie(unconfirmed.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title").value(Matchers.hasItem("Post do autor")));
        mockMvc.perform(get("/posts/" + postId).cookie(unconfirmed.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(unconfirmed.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/autorleitura/profile").cookie(unconfirmed.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/me").cookie(unconfirmed.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/categories").cookie(unconfirmed.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/search").param("q", "autor").cookie(unconfirmed.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/notifications").cookie(unconfirmed.cookie())).andExpect(status().isOk());

        // Escritas: tudo 403 EMAIL_NOT_CONFIRMED.
        mockMvc.perform(post("/posts")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Bloqueado\",\"content\":\"x\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"oi\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desired\":[]}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(post("/users/follows/batch")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desired\":[\"" + author.getPublicId() + "\"]}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(put("/users/me")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Leitor Cru\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(multipart("/users/picture")
                        .file(new MockMultipartFile("file", "foto.png", "image/png", new byte[] {1, 2, 3}))
                        .cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));

        // Sem sessão, as leituras privadas seguem exigindo login.
        mockMvc.perform(get("/posts")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/users/autorleitura/profile")).andExpect(status().isUnauthorized());
    }

    @Test
    void confirmarComASessaoAbertaLiberaAEscritaSemNovoLogin() throws Exception {
        registerUser("leitorcru", "leitorcru@example.com");
        LoginResult unconfirmed = login("leitorcru");
        User reader = userRepository.findByUsernameIgnoreCase("leitorcru");

        // Token de confirmação de conta emitido direto no banco
        // (nos testes de integração o EmailService é mock e não
        // emite token de verdade).
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusHours(1), reader, TokenPurpose.ACCOUNT_CONFIRMATION));

        MvcResult confirmResult = mockMvc.perform(
                        get("/users/confirm-account").param("token", token).cookie(unconfirmed.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        entityManager.flush();
        entityManager.clear();
        Cookie renewed = confirmResult.getResponse().getCookie("myportfy_token");
        org.assertj.core.api.Assertions.assertThat(renewed).isNotNull();

        // Com a sessão renovada, a escrita passa sem novo login.
        mockMvc.perform(post("/posts")
                        .cookie(renewed)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Agora vai\",\"content\":\"x\"}"))
                .andExpect(status().isCreated());
    }
}
