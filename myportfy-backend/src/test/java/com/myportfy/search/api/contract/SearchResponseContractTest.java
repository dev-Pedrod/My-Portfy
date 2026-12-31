package com.myportfy.search.api.contract;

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
 * Contrato de forma da busca (#927): as três seções (usuários,
 * posts e portfólios) com item em cada uma — página vazia não
 * fixaria a forma dos itens. Ver {@link ResponseContract}.
 *
 * <p>Desde a #1141 o item de postagem é o {@code PostResponse}
 * do feed (a tela monta o mesmo componente), então a fixture
 * preenche os campos condicionais dele como a do contrato do
 * feed: autor com foto e contador público, post com categoria,
 * foto com ajuste de enquadramento, e o estado de quem busca
 * (reação e favorito) aceso.
 */
class SearchResponseContractTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";

    private final ObjectMapper objectMapper = new ObjectMapper();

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

    @Test
    void buscaComAsTresSecoes() throws Exception {
        Long categoryId =
                categoryRepository.saveAndFlush(new Category("Tecnologia")).getId();
        LoginResult buscadora = registerConfirmAndLogin("c927busca", "c927busca@example.com");
        LoginResult autor = registerConfirmAndLogin("c927react", "c927react@example.com");
        darFoto("c927react");

        // Contador público do autor: quem busca enxerga o
        // viewCount do post alheio, como no feed.
        mockMvc.perform(put("/users/me")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"React Dev\",\"viewCountVisibility\":\"PUBLIC\"}"))
                .andExpect(status().isOk());

        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Guia de React\",\"content\":\"Hooks na pratica\",\"categoriesId\":["
                                + categoryId + "]}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        // Foto com ajuste de enquadramento (#1014): a fixture
        // preenche os campos condicionais da galeria, para o
        // contrato enxergar a forma inteira da imagem.
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://img.example/POST-c927react"));
        MvcResult uploaded = mockMvc.perform(
                        multipart("/posts/" + postId + "/images").file(png()).cookie(autor.cookie()))
                .andExpect(status().isCreated())
                .andReturn();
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

        // Estado de quem busca no post: reação (myReaction e o
        // resumo acendem) e favorito.
        reactToPostViaBatch(buscadora, postId, CORACAO).andExpect(status().isOk());
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(buscadora.cookie()))
                .andExpect(status().isOk());

        mockMvc.perform(put("/templates/me")
                        .cookie(buscadora.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Buscadora Dev\",\"headline\":\"Especialista React\","
                                + "\"bio\":\"Crio interfaces\",\"photoUrl\":\"https://example.com/foto.png\","
                                + "\"sections\":[{\"type\":\"PROJECTS\",\"title\":\"Projetos\",\"visible\":true,"
                                + "\"items\":[{\"title\":\"Dashboard React\"}]}]}"))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/search").param("q", "react").cookie(buscadora.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("search", result);
    }

    private MockMultipartFile png() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }
}
