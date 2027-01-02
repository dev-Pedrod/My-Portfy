package com.myportfy.social.api.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
 * Contratos de forma das respostas sociais (#927): perfil público
 * (com os posts recentes aninhados), posts e atividade do perfil,
 * listas de seguidores, lote de seguir e estados/listas de
 * silenciar e bloquear. As fixtures preenchem os condicionais:
 * foto, biografia, imagem e categoria no post, reação do leitor.
 * Ver {@link ResponseContract}.
 */
class SocialResponseContractTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";

    @Autowired
    private CategoryRepository categoryRepository;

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

    /** Autor com foto e biografia e um post com categoria e imagem; o leitor segue e reage. */
    private String cenaDePerfil(LoginResult autor, LoginResult leitor) throws Exception {
        darFoto("c927sautor");
        darFoto("c927sleitor");
        Long categoryId =
                categoryRepository.saveAndFlush(new Category("Tecnologia")).getId();
        mockMvc.perform(put("/users/me")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Maria Silva\",\"biography\":\"Headline do perfil\"}"))
                .andExpect(status().isOk());
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do perfil\",\"content\":\"Conteudo\",\"categoriesId\":["
                                + categoryId + "]}"))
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
        String imageId =
                com.jayway.jsonpath.JsonPath.read(uploaded.getResponse().getContentAsString(), "$.publicId");
        mockMvc.perform(patch("/posts/" + postId + "/images/" + imageId + "/frame")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"focusX\":0.4,\"focusY\":0.6,\"scale\":1.5,"
                                + "\"detailCrop\":{\"x\":0.1,\"y\":0.1,\"width\":0.8,\"height\":0.6}}"))
                .andExpect(status().isOk());
        followViaBatch(leitor, "c927sautor", true);
        reactToPostViaBatch(leitor, postId, CORACAO).andExpect(status().isOk());
        return postId;
    }

    @Test
    void perfilPublico() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");
        cenaDePerfil(autor, leitor);

        MvcResult result = mockMvc.perform(get("/users/c927sautor/profile").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("user-profile", result);
    }

    @Test
    void postsDoPerfil() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");
        cenaDePerfil(autor, leitor);

        MvcResult result = mockMvc.perform(get("/users/c927sautor/posts").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("profile-posts-page", result);
    }

    @Test
    void atividadeDoPerfil() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");
        darFoto("c927sautor");
        darFoto("c927sleitor");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(leitor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do leitor\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://img.example/POST-c927"));
        mockMvc.perform(multipart("/posts/" + postId + "/images").file(png()).cookie(leitor.cookie()))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario do autor\"}"))
                .andExpect(status().isCreated());
        reactToPostViaBatch(autor, postId, CORACAO).andExpect(status().isOk());
        followViaBatch(autor, "c927sleitor", true);

        MvcResult result = mockMvc.perform(get("/users/c927sautor/activity").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("activity-page", result);
    }

    @Test
    void paginaDeSeguidores() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");
        darFoto("c927sleitor");
        followViaBatch(leitor, "c927sautor", true);

        MvcResult result = mockMvc.perform(get("/users/c927sautor/followers").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("follow-page", result);
    }

    @Test
    void loteDeSeguir() throws Exception {
        registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");
        String alvoPublicId = userRepository
                .findByUsernameIgnoreCase("c927sautor")
                .getPublicId()
                .toString();

        MvcResult result = followBatchCall(leitor, alvoPublicId, true)
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("follow-batch", result);
    }

    @Test
    void estadoDeSilenciar() throws Exception {
        registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");

        MvcResult result = mockMvc.perform(put("/users/c927sautor/mute").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("mute-state", result);
    }

    @Test
    void estadoDeBloquear() throws Exception {
        registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");

        MvcResult result = mockMvc.perform(put("/users/c927sautor/block").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("block-state", result);
    }

    @Test
    void listaDeSilenciados() throws Exception {
        registerConfirmAndLogin("c927sautor", "c927sautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927sleitor", "c927sleitor@example.com");
        darFoto("c927sautor");
        mockMvc.perform(put("/users/c927sautor/mute").cookie(leitor.cookie())).andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/users/me/muted").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("block-mute-page", result);
    }

    private MockMultipartFile png() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }
}
