package com.myportfy.content.api.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das respostas de conteúdo (#927). O mesmo
 * {@code PostResponse} tem formas deliberadamente diferentes por
 * superfície — o feed preenche {@code followedByMe} do autor e o
 * comentário em destaque; o detalhe lido pelo autor preenche
 * {@code version} e o override de visibilidade — então cada
 * superfície tem o seu contrato. As fixtures preenchem os campos
 * condicionais ({@code NON_NULL}): imagem, categoria, reações,
 * comentário em destaque e contador visível. Ver
 * {@link ResponseContract}.
 */
class ContentResponseContractTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";
    private static final String RAIO = "\u26A1";

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private CategoryRepository categoryRepository;

    private record Cena(LoginResult autor, LoginResult leitor, String postId) {}

    private void darFoto(String username) {
        User user = userRepository.findByUsernameIgnoreCase(username);
        user.setProfilePictureURL("https://img.example/" + username + ".png");
        // Escolha de avatar preenchida (#1166): campo condicional
        // (NON_NULL) das respostas de autor, a fixture o preenche
        // como preenche a foto, para o contrato enxergar a chave.
        user.setAvatarChoice("{\"kind\":\"PERSONA\",\"id\":\"f3\"}");
        userRepository.saveAndFlush(user);
        entityManager.clear();
    }

    /** Autor com foto e contador público; post com categoria, imagem, reação e comentário do leitor. */
    private Cena cenaRica() throws Exception {
        return cena(false);
    }

    /** A mesma cena com o post só com foto (#1042): sem título e sem texto. */
    private Cena cenaSoFoto() throws Exception {
        return cena(true);
    }

    private Cena cena(boolean soFoto) throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927autor", "c927autor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927leitor", "c927leitor@example.com");
        darFoto("c927autor");
        darFoto("c927leitor");
        Long categoryId =
                categoryRepository.saveAndFlush(new Category("Tecnologia")).getId();

        mockMvc.perform(put("/users/me")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Maria Silva\",\"viewCountVisibility\":\"PUBLIC\"}"))
                .andExpect(status().isOk());

        String postBody = soFoto
                ? "{}"
                : "{\"title\":\"Post do contrato\",\"content\":\"Conteudo\",\"categoriesId\":[" + categoryId + "]}";
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(postBody))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://img.example/POST-c927"));
        MvcResult uploaded = mockMvc.perform(
                        multipart("/posts/" + postId + "/images").file(png()).cookie(autor.cookie()))
                .andExpect(status().isCreated())
                .andReturn();
        // Ajuste da foto (#1014): a fixture preenche também os
        // campos condicionais do corte, para o contrato enxergar a
        // forma inteira da imagem.
        String imageId = objectMapper
                .readTree(uploaded.getResponse().getContentAsString())
                .get("publicId")
                .asText();
        mockMvc.perform(patch("/posts/" + postId + "/images/" + imageId + "/frame")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"focusX\":0.4,\"focusY\":0.6,\"scale\":1.5,"
                                + "\"detailCrop\":{\"x\":0.1,\"y\":0.1,\"width\":0.8,\"height\":0.6}}"))
                .andExpect(status().isOk());

        followViaBatch(leitor, "c927autor", true);
        reactToPostViaBatch(leitor, postId, CORACAO).andExpect(status().isOk());
        MvcResult comentario = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(leitor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario em destaque\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String comentarioId = objectMapper
                .readTree(comentario.getResponse().getContentAsString())
                .get("publicId")
                .asText();
        reactToCommentViaBatch(autor, comentarioId, RAIO).andExpect(status().isOk());

        return new Cena(autor, leitor, postId);
    }

    @Test
    void paginaDoFeed() throws Exception {
        Cena cena = cenaRica();

        MvcResult result = mockMvc.perform(get("/posts").cookie(cena.leitor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("feed-page", result);
    }

    @Test
    void detalheDoPostLidoPeloAutor() throws Exception {
        Cena cena = cenaRica();
        mockMvc.perform(put("/posts/" + cena.postId())
                        .cookie(cena.autor().cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do contrato\",\"content\":\"Conteudo\","
                                + "\"viewCountVisibilityOverride\":\"PUBLIC\"}"))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(
                        get("/posts/" + cena.postId()).cookie(cena.autor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("post-detail", result);
    }

    @Test
    void detalheDePostSoComFoto() throws Exception {
        Cena cena = cenaSoFoto();
        // O override entra por um PUT sem título nem conteúdo: a
        // edição full-state mantém o post só com foto (#1042).
        mockMvc.perform(put("/posts/" + cena.postId())
                        .cookie(cena.autor().cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewCountVisibilityOverride\":\"PUBLIC\"}"))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(
                        get("/posts/" + cena.postId()).cookie(cena.autor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("post-detail-photo-only", result);
    }

    @Test
    void feedComPostSoComFoto() throws Exception {
        Cena cena = cenaSoFoto();

        MvcResult result = mockMvc.perform(get("/posts").cookie(cena.leitor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("feed-page-photo-only", result);
    }

    @Test
    void paginaDeSalvos() throws Exception {
        Cena cena = cenaRica();
        mockMvc.perform(put("/posts/" + cena.postId() + "/favorite")
                        .cookie(cena.leitor().cookie()))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(
                        get("/posts/favorites").cookie(cena.leitor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("favorites-page", result);
    }

    @Test
    void estadoDeFavorito() throws Exception {
        Cena cena = cenaRica();

        MvcResult result = mockMvc.perform(put("/posts/" + cena.postId() + "/favorite")
                        .cookie(cena.leitor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("favorite-state", result);
    }

    @Test
    void meusPosts() throws Exception {
        Cena cena = cenaRica();

        MvcResult result = mockMvc.perform(
                        get("/posts/mine").cookie(cena.autor().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("mine-posts", result);
    }

    @Test
    void categorias() throws Exception {
        categoryRepository.saveAndFlush(new Category("Tecnologia"));
        LoginResult leitor = registerConfirmAndLogin("c927leitor", "c927leitor@example.com");

        MvcResult result = mockMvc.perform(get("/categories").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("categories", result);
    }

    private MockMultipartFile png() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }
}
