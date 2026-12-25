package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.content.application.ContentRetention;
import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.content.infrastructure.PostImageRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URI;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Galeria de imagens da publicação (#559): endpoints novos, teto,
 * GIF sem reencodar, capa denormalizada sempre em sincronia e as
 * superfícies de leitura (feed, detalhe, salvos, perfil) com a
 * galeria em lote.
 */
class PostImagesIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private PostImageRepository postImageRepository;

    @Autowired
    private ContentRetention contentRetention;

    private Long categoryId;
    private LoginResult author;
    private LoginResult otherUser;
    private final AtomicInteger uploadSequence = new AtomicInteger();
    private final List<byte[]> uploadedBytes = new ArrayList<>();
    private final List<String> uploadedTypes = new ArrayList<>();

    @BeforeEach
    void setUp() throws Exception {
        categoryId = categoryRepository.saveAndFlush(new Category("Geral")).getId();
        author = registerConfirmAndLogin("dona", "dona@example.com");
        otherUser = registerConfirmAndLogin("vizinho", "vizinho@example.com");
        uploadSequence.set(0);
        uploadedBytes.clear();
        uploadedTypes.clear();
        when(imageStorageService.uploadFile(any(), anyString(), anyString())).thenAnswer(invocation -> {
            uploadedBytes.add(invocation.getArgument(0, InputStream.class).readAllBytes());
            uploadedTypes.add(invocation.getArgument(2, String.class));
            return URI.create("https://cdn.example.com/POST-img-" + uploadSequence.incrementAndGet());
        });
    }

    private String createPost(LoginResult login) throws Exception {
        String body =
                """
                {
                  "title": "Post com galeria",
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

    /** Adiciona uma imagem pela API nova e devolve o corpo da resposta. */
    private String addImage(String postPublicId, LoginResult login) throws Exception {
        MvcResult result = mockMvc.perform(multipart("/posts/" + postPublicId + "/images")
                        .file(pngFile())
                        .cookie(login.cookie()))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String detail(String postPublicId, LoginResult login) throws Exception {
        return mockMvc.perform(get("/posts/" + postPublicId).cookie(login.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    @Test
    void adicionarImagemRetorna201EPersisteNaGaleria() throws Exception {
        String postId = createPost(author);

        String response = addImage(postId, author);
        String imagePublicId = JsonPath.read(response, "$.publicId");
        assertThat(imagePublicId).isNotBlank();
        assertThat((String) JsonPath.read(response, "$.url")).startsWith("https://cdn.example.com/POST-img-");
        assertThat((int) JsonPath.read(response, "$.position")).isZero();
        assertThat(JsonPath.read(response, "$.imageFocusX").toString()).isEqualTo("0.5");
        assertThat(JsonPath.read(response, "$.imageScale").toString()).isEqualTo("1.0");

        String post = detail(postId, author);
        assertThat((int) JsonPath.read(post, "$.images.length()")).isEqualTo(1);
        assertThat((String) JsonPath.read(post, "$.images[0].publicId")).isEqualTo(imagePublicId);
        // Capa denormalizada acompanha a posição 0.
        assertThat((String) JsonPath.read(post, "$.imageURL")).isEqualTo(JsonPath.read(post, "$.images[0].url"));
    }

    @Test
    void sextaImagemRetorna422() throws Exception {
        String postId = createPost(author);
        for (int i = 0; i < 5; i++) {
            addImage(postId, author);
        }
        mockMvc.perform(multipart("/posts/" + postId + "/images")
                        .file(pngFile())
                        .cookie(author.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_IMAGE_LIMIT_REACHED"));

        String post = detail(postId, author);
        assertThat((int) JsonPath.read(post, "$.images.length()")).isEqualTo(5);
    }

    @Test
    void gifEhAceitoSemReencodar() throws Exception {
        String postId = createPost(author);
        byte[] gif = Base64.getDecoder().decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7");
        MockMultipartFile file = new MockMultipartFile("file", "anim.gif", "image/gif", gif);

        mockMvc.perform(multipart("/posts/" + postId + "/images").file(file).cookie(author.cookie()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.position").value(0));

        // Os bytes que chegaram ao storage são os do GIF original,
        // com o content-type de GIF (nada de conversão para JPG).
        assertThat(uploadedTypes).containsExactly("image/gif");
        assertThat(uploadedBytes.get(0)).isEqualTo(gif);
    }

    @Test
    void gifAcimaDe1600pxEhRejeitado() throws Exception {
        String postId = createPost(author);
        // Cabeçalho GIF89a declarando 2000x100: basta o cabeçalho,
        // a rejeição é pela dimensão lida dele.
        byte[] gif = new byte[] {'G', 'I', 'F', '8', '9', 'a', (byte) 0xD0, 0x07, 0x64, 0x00, 0, 0, 0, ';'};
        MockMultipartFile file = new MockMultipartFile("file", "grande.gif", "image/gif", gif);

        mockMvc.perform(multipart("/posts/" + postId + "/images").file(file).cookie(author.cookie()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void removerImagemDoMeioRecompactaPosicoes() throws Exception {
        String postId = createPost(author);
        addImage(postId, author);
        String middle = addImage(postId, author);
        addImage(postId, author);
        String middlePublicId = JsonPath.read(middle, "$.publicId");

        mockMvc.perform(delete("/posts/" + postId + "/images/" + middlePublicId).cookie(author.cookie()))
                .andExpect(status().isNoContent());

        String post = detail(postId, author);
        assertThat((int) JsonPath.read(post, "$.images.length()")).isEqualTo(2);
        assertThat((int) JsonPath.read(post, "$.images[0].position")).isZero();
        assertThat((int) JsonPath.read(post, "$.images[1].position")).isEqualTo(1);
        assertThat((String) JsonPath.read(post, "$.images[0].url")).contains("POST-img-1");
        assertThat((String) JsonPath.read(post, "$.images[1].url")).contains("POST-img-3");
    }

    @Test
    void removerCapaPromoveProximaEAtualizaImageUrl() throws Exception {
        String postId = createPost(author);
        String cover = addImage(postId, author);
        addImage(postId, author);
        String coverPublicId = JsonPath.read(cover, "$.publicId");

        mockMvc.perform(delete("/posts/" + postId + "/images/" + coverPublicId).cookie(author.cookie()))
                .andExpect(status().isNoContent());

        String post = detail(postId, author);
        assertThat((int) JsonPath.read(post, "$.images.length()")).isEqualTo(1);
        assertThat((String) JsonPath.read(post, "$.imageURL")).contains("POST-img-2");
        assertThat((String) JsonPath.read(post, "$.images[0].url")).contains("POST-img-2");
    }

    @Test
    void reordenarTrocaPosicoesEAtualizaCapa() throws Exception {
        String postId = createPost(author);
        String first = JsonPath.read(addImage(postId, author), "$.publicId");
        String second = JsonPath.read(addImage(postId, author), "$.publicId");
        String third = JsonPath.read(addImage(postId, author), "$.publicId");

        String body = "{\"imageIds\": [\"" + third + "\", \"" + second + "\", \"" + first + "\"]}";
        mockMvc.perform(put("/posts/" + postId + "/images/order")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].publicId").value(third))
                .andExpect(jsonPath("$[0].position").value(0));

        String post = detail(postId, author);
        assertThat((String) JsonPath.read(post, "$.images[0].publicId")).isEqualTo(third);
        assertThat((String) JsonPath.read(post, "$.images[2].publicId")).isEqualTo(first);
        assertThat((String) JsonPath.read(post, "$.imageURL")).contains("POST-img-3");
    }

    @Test
    void reordenarComConjuntoErradoRetorna422() throws Exception {
        String postId = createPost(author);
        String first = JsonPath.read(addImage(postId, author), "$.publicId");
        addImage(postId, author);

        // Falta uma imagem do conjunto atual.
        mockMvc.perform(put("/posts/" + postId + "/images/order")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageIds\": [\"" + first + "\"]}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_IMAGE_ORDER_MISMATCH"));

        // Entra uma imagem que não é do post.
        mockMvc.perform(put("/posts/" + postId + "/images/order")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageIds\": [\"" + first + "\", \"" + UUID.randomUUID() + "\"]}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_IMAGE_ORDER_MISMATCH"));
    }

    @Test
    void ajustarRecorteAtualizaFocoEEscala() throws Exception {
        String postId = createPost(author);
        String imagePublicId = JsonPath.read(addImage(postId, author), "$.publicId");

        mockMvc.perform(patch("/posts/" + postId + "/images/" + imagePublicId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageFocusX\": 0.25, \"imageScale\": 2.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.imageFocusX").value(0.25))
                .andExpect(jsonPath("$.imageFocusY").value(0.5))
                .andExpect(jsonPath("$.imageScale").value(2.5));

        String post = detail(postId, author);
        assertThat(JsonPath.read(post, "$.images[0].imageFocusX").toString()).isEqualTo("0.25");
    }

    @Test
    void ajustarRecorteForaDaFaixaRetorna422() throws Exception {
        String postId = createPost(author);
        String imagePublicId = JsonPath.read(addImage(postId, author), "$.publicId");

        mockMvc.perform(patch("/posts/" + postId + "/images/" + imagePublicId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageFocusX\": 1.5}"))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(patch("/posts/" + postId + "/images/" + imagePublicId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageScale\": 0.5}"))
                .andExpect(status().isUnprocessableEntity());
    }

    // Regressão da #304 — coberto também por este teste (auditoria #734).
    @Test
    void outroUsuarioNaoAlteraGaleria() throws Exception {
        String postId = createPost(author);
        String imagePublicId = JsonPath.read(addImage(postId, author), "$.publicId");

        mockMvc.perform(multipart("/posts/" + postId + "/images")
                        .file(pngFile())
                        .cookie(otherUser.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/posts/" + postId + "/images/" + imagePublicId).cookie(otherUser.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/posts/" + postId + "/images/order")
                        .cookie(otherUser.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageIds\": [\"" + imagePublicId + "\"]}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/posts/" + postId + "/images/" + imagePublicId)
                        .cookie(otherUser.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"imageFocusX\": 0.1}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void postPorIdSequencialNasRotasDaGaleriaRetorna404() throws Exception {
        mockMvc.perform(multipart("/posts/1/images").file(pngFile()).cookie(author.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/posts/1/images/" + UUID.randomUUID()).cookie(author.cookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void feedSalvosEPerfilRetornamImagensOrdenadas() throws Exception {
        String postId = createPost(author);
        addImage(postId, author);
        addImage(postId, author);

        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].images.length()").value(2))
                .andExpect(jsonPath("$.content[0].images[0].position").value(0))
                .andExpect(jsonPath("$.content[0].images[1].position").value(1));

        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(otherUser.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/favorites").cookie(otherUser.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].images.length()").value(2));

        mockMvc.perform(get("/users/dona/posts").cookie(otherUser.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].images.length()").value(2));
    }

    @Test
    void uploadLegadoSubstituiGaleriaEDeleteLegadoLimpa() throws Exception {
        String postId = createPost(author);
        addImage(postId, author);
        addImage(postId, author);

        // O fluxo legado é de imagem única: trocar a foto substitui
        // a galeria inteira pela nova, na posição 0.
        mockMvc.perform(multipart("/posts/upload-image/" + postId)
                        .file(pngFile())
                        .cookie(author.cookie()))
                .andExpect(status().isCreated());
        String post = detail(postId, author);
        assertThat((int) JsonPath.read(post, "$.images.length()")).isEqualTo(1);
        assertThat((String) JsonPath.read(post, "$.images[0].url")).isEqualTo(JsonPath.read(post, "$.imageURL"));

        mockMvc.perform(delete("/posts/delete-image/" + postId).cookie(author.cookie()))
                .andExpect(status().isNoContent());
        // Sem capa, o campo imageURL some do JSON (NON_NULL).
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images.length()").value(0))
                .andExpect(jsonPath("$.imageURL").doesNotExist());
    }

    @Test
    void expurgoColetaUrlsDaGaleriaELimpaLinhas() throws Exception {
        String postId = createPost(author);
        addImage(postId, author);
        addImage(postId, author);
        Long authorId = userRepository.findByUsernameIgnoreCase("dona").getId();

        // Além da capa denormalizada, a segunda foto só existe na
        // galeria — o expurgo precisa coletar as duas.
        List<String> urls = contentRetention.postImageUrls(authorId);
        assertThat(urls).hasSize(2);
        assertThat(urls.toString()).contains("POST-img-1").contains("POST-img-2");

        contentRetention.clearPostImagesForUser(authorId);
        entityManager.flush();
        entityManager.clear();
        assertThat(postImageRepository.findAll()).isEmpty();
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images.length()").value(0))
                .andExpect(jsonPath("$.imageURL").doesNotExist());
    }

    // Regressão da #304 (auditoria #734): a exclusão legada da foto
    // por id do post, vinda de quem não é o autor, é proibida, a
    // imagem fica no post e nada é apagado no provedor.
    @Test
    void deleteLegadoPorNaoAutorEProibidoEImagemFica() throws Exception {
        String postId = createPost(author);
        addImage(postId, author);

        mockMvc.perform(delete("/posts/delete-image/" + postId).cookie(otherUser.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images.length()").value(1))
                .andExpect(jsonPath("$.imageURL").value("https://cdn.example.com/POST-img-1"));
        verify(imageStorageService, never()).deletePicture(anyString());
    }
}
