package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Ajuste de exibição da foto (#1014): o PATCH do frame grava o
 * enquadramento do feed (foco/escala) e o corte do post aberto,
 * só para o autor, com as faixas validadas; a leitura (detalhe e
 * feed) devolve os campos, e o corte some do JSON quando limpo.
 */
class PostImageFrameIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    private Long categoryId;
    private LoginResult author;
    private LoginResult otherUser;
    private String postId;
    private String imageId;

    @BeforeEach
    void setUp() throws Exception {
        categoryId = categoryRepository.saveAndFlush(new Category("Geral")).getId();
        author = registerConfirmAndLogin("autora", "autora@example.com");
        otherUser = registerConfirmAndLogin("vizinho", "vizinho@example.com");
        postId = createPost(author);
        imageId = addImage(postId, author);
    }

    private String createPost(LoginResult login) throws Exception {
        String body =
                """
                {
                  "title": "Post com foto ajustavel",
                  "content": "Conteudo do post",
                  "categoriesId": [%d]
                }
                """
                        .formatted(categoryId);
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private MockMultipartFile pngFile() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }

    private String addImage(String postPublicId, LoginResult login) throws Exception {
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://cdn.example.com/POST-frame-1"));
        MvcResult result = mockMvc.perform(multipart("/posts/" + postPublicId + "/images")
                        .file(pngFile())
                        .cookie(login.cookie()))
                .andExpect(status().isCreated())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    private String frameBody(String detailCropJson) {
        return "{\"focusX\":0.25,\"focusY\":0.75,\"scale\":2.5,\"detailCrop\":" + detailCropJson + "}";
    }

    private org.springframework.test.web.servlet.ResultActions patchFrame(
            String postRef, String imageRef, LoginResult login, String body) throws Exception {
        return mockMvc.perform(patch("/posts/" + postRef + "/images/" + imageRef + "/frame")
                .cookie(login.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    @Test
    void autorAjustaFrameECorteEPersisteNaLeitura() throws Exception {
        patchFrame(postId, imageId, author, frameBody("{\"x\":0.1,\"y\":0.2,\"width\":0.8,\"height\":0.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.focusX").value(0.25))
                .andExpect(jsonPath("$.focusY").value(0.75))
                .andExpect(jsonPath("$.scale").value(2.5))
                .andExpect(jsonPath("$.detailCropX").value(0.1))
                .andExpect(jsonPath("$.detailCropY").value(0.2))
                .andExpect(jsonPath("$.detailCropWidth").value(0.8))
                .andExpect(jsonPath("$.detailCropHeight").value(0.5));

        String detail = mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertThat((double) JsonPath.read(detail, "$.images[0].focusX")).isEqualTo(0.25);
        assertThat((double) JsonPath.read(detail, "$.images[0].detailCropWidth"))
                .isEqualTo(0.8);

        // O feed carrega o mesmo ajuste (a renderização consome dele).
        mockMvc.perform(get("/posts").cookie(otherUser.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].images[0].scale").value(2.5))
                .andExpect(jsonPath("$.content[0].images[0].detailCropHeight").value(0.5));
    }

    @Test
    void detailCropNuloLimpaOCorteEMantemOFrameDoFeed() throws Exception {
        patchFrame(postId, imageId, author, frameBody("{\"x\":0.1,\"y\":0.1,\"width\":0.5,\"height\":0.5}"))
                .andExpect(status().isOk());

        patchFrame(postId, imageId, author, frameBody("null"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.focusX").value(0.25))
                .andExpect(jsonPath("$.detailCropX").doesNotExist())
                .andExpect(jsonPath("$.detailCropWidth").doesNotExist());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images[0].detailCropX").doesNotExist())
                .andExpect(jsonPath("$.images[0].scale").value(2.5));
    }

    @Test
    void imagemSemAjusteSaiComPadraoESemCorte() throws Exception {
        // Sem nenhum PATCH: foco/escala padrão da V45 e nenhum campo
        // de corte no JSON — o front lê "sem ajuste" daqui.
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images[0].focusX").value(0.5))
                .andExpect(jsonPath("$.images[0].focusY").value(0.5))
                .andExpect(jsonPath("$.images[0].scale").value(1.0))
                .andExpect(jsonPath("$.images[0].detailCropX").doesNotExist());
    }

    @Test
    void naoAutorNaoAjustaFrame() throws Exception {
        patchFrame(postId, imageId, otherUser, frameBody("null")).andExpect(status().isForbidden());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images[0].focusX").value(0.5))
                .andExpect(jsonPath("$.images[0].scale").value(1.0));
    }

    @Test
    void faixasForaDoIntervaloRetornam422() throws Exception {
        // Foco acima de 1.
        patchFrame(postId, imageId, author, "{\"focusX\":1.5,\"focusY\":0.5,\"scale\":1,\"detailCrop\":null}")
                .andExpect(status().isUnprocessableEntity());
        // Escala abaixo de 1 e acima de 4.
        patchFrame(postId, imageId, author, "{\"focusX\":0.5,\"focusY\":0.5,\"scale\":0.5,\"detailCrop\":null}")
                .andExpect(status().isUnprocessableEntity());
        patchFrame(postId, imageId, author, "{\"focusX\":0.5,\"focusY\":0.5,\"scale\":4.5,\"detailCrop\":null}")
                .andExpect(status().isUnprocessableEntity());
        // Largura do corte abaixo do mínimo de 0.1.
        patchFrame(postId, imageId, author, frameBody("{\"x\":0.1,\"y\":0.1,\"width\":0.05,\"height\":0.5}"))
                .andExpect(status().isUnprocessableEntity());
        // Campo obrigatório ausente.
        patchFrame(postId, imageId, author, "{\"focusY\":0.5,\"scale\":1,\"detailCrop\":null}")
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void corteQueEstouraAFotoRetorna422ComCodigo() throws Exception {
        // x + width = 1.1: cada campo está na faixa, mas o retângulo
        // não cabe na foto.
        patchFrame(postId, imageId, author, frameBody("{\"x\":0.6,\"y\":0.1,\"width\":0.5,\"height\":0.5}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_IMAGE_FRAME_INVALID"));
        // y + height = 1.2, idem na vertical.
        patchFrame(postId, imageId, author, frameBody("{\"x\":0.1,\"y\":0.7,\"width\":0.5,\"height\":0.5}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_IMAGE_FRAME_INVALID"));
    }

    @Test
    void postOuImagemInexistenteRetorna404() throws Exception {
        patchFrame(UUID.randomUUID().toString(), imageId, author, frameBody("null"))
                .andExpect(status().isNotFound());
        patchFrame(postId, UUID.randomUUID().toString(), author, frameBody("null"))
                .andExpect(status().isNotFound());
        // Id sequencial não é aceito em nenhuma das duas pontas (#592).
        patchFrame("1", imageId, author, frameBody("null")).andExpect(status().isNotFound());
        patchFrame(postId, "1", author, frameBody("null")).andExpect(status().isNotFound());
    }
}
