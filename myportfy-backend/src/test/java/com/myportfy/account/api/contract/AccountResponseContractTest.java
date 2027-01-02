package com.myportfy.account.api.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.time.LocalDateTime;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das respostas de conta (#927): a própria conta
 * completa, o autor enxuto devolvido a terceiros, disponibilidade de
 * username, sugestões de menção e os mapas de cadastro/foto. As
 * fixtures preenchem os campos condicionais ({@code NON_NULL}) —
 * foto, biografia, nascimento, texto do gênero "Outro" (#1128) —
 * para o conjunto de chaves ser o real.
 * Ver {@link ResponseContract}.
 */
class AccountResponseContractTest extends IntegrationTestSupport {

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

    @Test
    void minhaConta() throws Exception {
        LoginResult eu = registerConfirmAndLogin("c927conta", "c927conta@example.com");
        darFoto("c927conta");
        mockMvc.perform(put("/users/me")
                        .cookie(eu.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Maria Silva\",\"birthDate\":\"2000-05-10\","
                                + "\"gender\":\"OTHER\",\"genderDescription\":\"não-binárie\","
                                + "\"biography\":\"Bio da conta\","
                                + "\"viewCountVisibility\":\"PUBLIC\"}"))
                .andExpect(status().isOk());
        // Troca de e-mail pendente (#1057): o /users/me ganha
        // pendingEmail e emailChangeStep, e a abertura da troca
        // tem contrato próprio.
        MvcResult change = mockMvc.perform(post("/users/me/email-change")
                        .cookie(eu.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newEmail\":\"c927conta.novo@example.com\",\"currentPassword\":\"" + PASSWORD
                                + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        ResponseContract.assertShape("email-change", change);

        MvcResult result = mockMvc.perform(get("/users/me").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("user-me", result);
    }

    @Test
    void usuarioVistoPorTerceiro() throws Exception {
        registerConfirmAndLogin("c927alvo", "c927alvo@example.com");
        darFoto("c927alvo");
        LoginResult leitor = registerConfirmAndLogin("c927leitor", "c927leitor@example.com");
        String publicId = userRepository
                .findByUsernameIgnoreCase("c927alvo")
                .getPublicId()
                .toString();

        MvcResult result = mockMvc.perform(get("/users/" + publicId).cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("user-by-id", result);
    }

    @Test
    void disponibilidadeDeUsername() throws Exception {
        MvcResult result = mockMvc.perform(get("/users/username-availability").param("username", "c927livre"))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("username-availability", result);
    }

    @Test
    void sugestoesDeMencao() throws Exception {
        registerConfirmAndLogin("c927menc", "c927menc@example.com");
        LoginResult eu = registerConfirmAndLogin("c927busca", "c927busca@example.com");

        MvcResult result = mockMvc.perform(
                        get("/users/suggestions").param("q", "c927menc").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("user-suggestions", result);
    }

    @Test
    void descobertaDeCriadores() throws Exception {
        // Criadora com foto e post: preenche os campos condicionais
        // (foto e gênero) do autor enxuto da descoberta (#1061).
        registerConfirmAndLogin("c927criadora", "c927criadora@example.com");
        darFoto("c927criadora");
        User criadora = userRepository.findByUsernameIgnoreCase("c927criadora");
        Post post = new Post();
        post.setTitle("Post da criadora");
        post.setContent("Conteúdo da criadora");
        post.setAuthor(criadora);
        post.setCreatedAt(LocalDateTime.now());
        entityManager.persist(post);
        entityManager.flush();
        entityManager.clear();
        LoginResult eu = registerConfirmAndLogin("c927descobre", "c927descobre@example.com");

        MvcResult result = mockMvc.perform(get("/users/discover").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("user-discover", result);
    }

    @Test
    void cadastro() throws Exception {
        String body =
                """
                {
                  "email": "c927novo@example.com",
                  "fullName": "Maria Silva",
                  "username": "c927novo",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """
                        .formatted(PASSWORD, PASSWORD);

        MvcResult result = mockMvc.perform(
                        post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andReturn();

        ResponseContract.assertShape("user-signup", result);
    }

    @Test
    void uploadDeFotoDePerfil() throws Exception {
        LoginResult eu = registerConfirmAndLogin("c927foto", "c927foto@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://img.example/USER-c927"));

        MvcResult result = mockMvc.perform(
                        multipart("/users/picture").file(png()).cookie(eu.cookie()))
                .andExpect(status().isCreated())
                .andReturn();

        ResponseContract.assertShape("profile-picture", result);
    }

    private MockMultipartFile png() throws Exception {
        BufferedImage image = new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }
}
