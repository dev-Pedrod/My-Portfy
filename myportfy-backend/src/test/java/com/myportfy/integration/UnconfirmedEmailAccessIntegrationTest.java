package com.myportfy.integration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import com.myportfy.portfolio.domain.PortfolioPreset;
import com.myportfy.portfolio.infrastructure.PortfolioPresetRepository;
import jakarta.servlet.http.Cookie;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.UUID;
import javax.imageio.ImageIO;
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
 * volta sem ninguém perceber. A #1120 estendeu a mesma régua às
 * escritas que faltavam: portfólio inteiro (salvar, uploads de
 * foto/logo e presets) e editar/apagar post e a imagem legada.
 */
class UnconfirmedEmailAccessIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PortfolioPresetRepository presetRepository;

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
                        post("/users/confirm-account").param("token", token).cookie(unconfirmed.cookie()))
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

    private byte[] pngBytes() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    private String portfolioJson() {
        return """
                {"displayName": "Escritor Bloqueado", "sections": []}
                """;
    }

    private String presetJson() {
        return """
                {"name":"Minha montagem","section":{"type":"CUSTOM","title":"Montagem","visible":true,"items":[]}}
                """;
    }

    /**
     * Regressão da #1120: as escritas do portfólio e a edição, a
     * exclusão e a imagem legada do post escapavam da trava da
     * #1057 — a conta não confirmada escrevia nelas. Todas passam
     * a responder o mesmo 403 EMAIL_NOT_CONFIRMED das demais
     * escritas, sem efeito colateral; a leitura segue aberta.
     */
    @Test
    void naoConfirmadoNaoEscreveNoPortfolioNemEditaPost() throws Exception {
        registerUser("bloqueado", "bloqueado@example.com");
        LoginResult unconfirmed = login("bloqueado");
        User owner = userRepository.findByUsernameIgnoreCase("bloqueado");

        // Post próprio com capa, criado direto no banco: sem a
        // trava, editar/apagar/remover a imagem passariam.
        Post post = new Post();
        post.setTitle("Post do bloqueado");
        post.setContent("Conteúdo do post do bloqueado");
        post.setImageURL("https://cdn.example.com/capa.png");
        post.setAuthor(owner);
        post.setCreatedAt(LocalDateTime.now());
        String postId = postRepository.saveAndFlush(post).getPublicId().toString();

        PortfolioPreset preset = presetRepository.saveAndFlush(new PortfolioPreset(
                owner,
                "Preset do bloqueado",
                "{\"type\":\"CUSTOM\",\"title\":\"Montagem\",\"visible\":true,\"items\":[]}"));
        String presetId = preset.getPublicId().toString();

        // Leituras do portfólio e dos próprios posts: 200.
        mockMvc.perform(get("/templates/me").cookie(unconfirmed.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/templates/me/presets").cookie(unconfirmed.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/mine").cookie(unconfirmed.cookie())).andExpect(status().isOk());

        // Escritas do portfólio: tudo 403 EMAIL_NOT_CONFIRMED.
        mockMvc.perform(put("/templates/me")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(multipart("/templates/me/photo")
                        .file(new MockMultipartFile("file", "foto.png", "image/png", pngBytes()))
                        .cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(multipart("/templates/me/logo")
                        .file(new MockMultipartFile(
                                "file",
                                "logo.svg",
                                "image/svg+xml",
                                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"></svg>"
                                        .getBytes(StandardCharsets.UTF_8)))
                        .cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(post("/templates/me/presets")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(presetJson()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(delete("/templates/me/presets/" + presetId).cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));

        // Editar, remover a imagem legada e apagar o post: idem.
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Editado\",\"content\":\"x\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(delete("/posts/delete-image/" + postId).cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
        mockMvc.perform(delete("/posts/" + postId).cookie(unconfirmed.cookie()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));

        // Nada foi escrito: preset e post seguem intactos.
        org.assertj.core.api.Assertions.assertThat(presetRepository.findById(preset.getId()))
                .isPresent();
        org.assertj.core.api.Assertions.assertThat(postRepository.findById(post.getId()))
                .isPresent();
    }

    /** Regressão da #1120: com o e-mail confirmado, as mesmas escritas funcionam. */
    @Test
    void confirmadoEscreveNoPortfolioEEditaPost() throws Exception {
        LoginResult confirmed = registerConfirmAndLogin("liberado", "liberado@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenAnswer(invocation -> URI.create("https://cdn.example.com/" + invocation.getArgument(1)));

        mockMvc.perform(put("/templates/me")
                        .cookie(confirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson()))
                .andExpect(status().isOk());
        mockMvc.perform(multipart("/templates/me/photo")
                        .file(new MockMultipartFile("file", "foto.png", "image/png", pngBytes()))
                        .cookie(confirmed.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").exists());
        mockMvc.perform(multipart("/templates/me/logo")
                        .file(new MockMultipartFile(
                                "file",
                                "logo.svg",
                                "image/svg+xml",
                                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"></svg>"
                                        .getBytes(StandardCharsets.UTF_8)))
                        .cookie(confirmed.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoImageUrl").exists());

        String createdPreset = mockMvc.perform(post("/templates/me/presets")
                        .cookie(confirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(presetJson()))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String presetId = new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(createdPreset)
                .get("publicId")
                .asText();
        mockMvc.perform(delete("/templates/me/presets/" + presetId).cookie(confirmed.cookie()))
                .andExpect(status().isNoContent());

        String postId = mockMvc.perform(post("/posts")
                        .cookie(confirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do liberado\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        mockMvc.perform(multipart("/posts/" + postId + "/images")
                        .file(new MockMultipartFile("file", "foto.png", "image/png", pngBytes()))
                        .cookie(confirmed.cookie()))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(confirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post editado\",\"content\":\"Conteúdo editado\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/posts/delete-image/" + postId).cookie(confirmed.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/posts/" + postId).cookie(confirmed.cookie())).andExpect(status().isNoContent());
    }
}
