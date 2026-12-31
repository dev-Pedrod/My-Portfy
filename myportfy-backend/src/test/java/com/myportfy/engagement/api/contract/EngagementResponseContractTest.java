package com.myportfy.engagement.api.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.User;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das respostas de engajamento (#927):
 * comentários (raízes e respostas têm formas diferentes — a
 * resposta preenche {@code replyTo}), o "quem reagiu", o lote de
 * reações e o upload de imagem de comentário. As fixtures preenchem
 * os campos condicionais: reação no comentário, grupos de emoji e
 * autor com foto. Ver {@link ResponseContract}.
 */
class EngagementResponseContractTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";
    private static final String RAIO = "\u26A1";

    private final ObjectMapper objectMapper = new ObjectMapper();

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

    private String criarPost(LoginResult autor) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do contrato\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return created.getResponse().getContentAsString();
    }

    private String comentar(LoginResult autor, String postId, String body) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper
                .readTree(result.getResponse().getContentAsString())
                .get("publicId")
                .asText();
    }

    @Test
    void paginaDeComentariosRaiz() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927eautor", "c927eautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927eleitor", "c927eleitor@example.com");
        darFoto("c927eleitor");
        String postId = criarPost(autor);
        when(imageStorageService.isStorageUrl(anyString())).thenReturn(true);
        String raizId = comentar(
                leitor, postId, "{\"content\":\"Comentario raiz\",\"imageUrl\":\"https://img.example/c.png\"}");
        reactToCommentViaBatch(autor, raizId, CORACAO).andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("comments-page", result);
    }

    @Test
    void paginaDeRespostas() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927eautor", "c927eautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927eleitor", "c927eleitor@example.com");
        darFoto("c927eautor");
        String postId = criarPost(autor);
        String raizId = comentar(leitor, postId, "{\"content\":\"Comentario raiz\"}");
        comentar(autor, postId, "{\"content\":\"Resposta\",\"parentPublicId\":\"" + raizId + "\"}");

        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments/" + raizId + "/replies")
                        .cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("comment-replies-page", result);
    }

    @Test
    void quemReagiu() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927eautor", "c927eautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927eleitor", "c927eleitor@example.com");
        LoginResult terceiro = registerConfirmAndLogin("c927eterce", "c927eterce@example.com");
        darFoto("c927eleitor");
        darFoto("c927eterce");
        String postId = criarPost(autor);
        reactToPostViaBatch(leitor, postId, CORACAO).andExpect(status().isOk());
        reactToPostViaBatch(terceiro, postId, RAIO).andExpect(status().isOk());

        MvcResult result = mockMvc.perform(
                        get("/posts/" + postId + "/reactions").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("reactions-list", result);
    }

    @Test
    void loteDeReacoes() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927eautor", "c927eautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("c927eleitor", "c927eleitor@example.com");
        String postId = criarPost(autor);

        MvcResult result = reactToPostViaBatch(leitor, postId, CORACAO)
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("reaction-batch", result);
    }

    @Test
    void uploadDeImagemDeComentario() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927eautor", "c927eautor@example.com");
        String postId = criarPost(autor);
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://img.example/COMMENT-c927"));

        MvcResult result = mockMvc.perform(multipart("/posts/" + postId + "/comments/upload-image")
                        .file(png())
                        .cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("comment-image-upload", result);
    }

    private MockMultipartFile png() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }
}
