package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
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

import com.jayway.jsonpath.JsonPath;
import com.myportfy.account.domain.User;
import com.myportfy.content.application.PurgeEmptyPosts;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #1042: post só com foto (sem título nem texto) é válido; o
 * conteúdo virou opcional na criação e na edição, com o
 * invariante de que o post nunca fica totalmente vazio — a
 * edição e a remoção da última foto barram (422), e a limpeza
 * diária recolhe o vazio abandonado há mais de 24h.
 */
class PhotoOnlyPostIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PurgeEmptyPosts purgeEmptyPosts;

    private LoginResult author;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("fotografa", "fotografa@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(java.net.URI.create("https://cdn.example.com/foto.jpg"));
    }

    private String createPost(String body) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(location).isNotBlank();
        return location.substring(location.lastIndexOf('/') + 1);
    }

    private void addImage(String postId) throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        MockMultipartFile file = new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
        mockMvc.perform(multipart("/posts/" + postId + "/images").file(file).cookie(author.cookie()))
                .andExpect(status().isCreated());
    }

    private String detail(String postId) throws Exception {
        return mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    @Test
    void criarPostSemTituloNemTextoEAnexarFotoFunciona() throws Exception {
        // Antes da #1042: 400 na validação ou 500 na normalização
        // sobre o conteúdo nulo.
        String postId = createPost("{}");

        addImage(postId);

        String post = detail(postId);
        assertThat((int) JsonPath.read(post, "$.images.length()")).isEqualTo(1);
        assertThat((String) JsonPath.read(post, "$.imageURL")).isEqualTo("https://cdn.example.com/foto.jpg");
        // Conteúdo nulo some da resposta (NON_NULL), não volta "".
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").doesNotExist())
                .andExpect(jsonPath("$.title").value(""));
    }

    @Test
    void criarPostSoComTituloFunciona() throws Exception {
        String postId = createPost("{\"title\": \"Só o título\"}");

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Só o título"))
                .andExpect(jsonPath("$.content").doesNotExist());
    }

    @Test
    void conteudoSoEspacosNaCriacaoGravaNulo() throws Exception {
        String postId = createPost("{\"title\": \"Com título\", \"content\": \"   \"}");

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").doesNotExist());
        Post stored =
                postRepository.findByPublicId(java.util.UUID.fromString(postId)).orElseThrow();
        assertThat(stored.getContent()).isNull();
    }

    @Test
    void editarPostComFotoEsvaziandoTextoGravaNulo() throws Exception {
        String postId = createPost("{\"content\": \"Texto que vai sair\"}");
        addImage(postId);

        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"\", \"content\": \"\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").doesNotExist())
                .andExpect(jsonPath("$.images.length()").value(1));
    }

    @Test
    void editarPostSemFotoEsvaziandoTudoDevolve422ENaoAltera() throws Exception {
        String postId = createPost("{\"title\": \"Título\", \"content\": \"Texto original\"}");

        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"\", \"content\": \"\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_EMPTY"))
                .andExpect(jsonPath("$.message").value("A publicação está vazia."));

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Título"))
                .andExpect(jsonPath("$.content").value("Texto original"));
    }

    @Test
    void removerUltimaFotoDePostSemTextoDevolve422() throws Exception {
        String postId = createPost("{}");
        addImage(postId);
        String imageId = JsonPath.read(detail(postId), "$.images[0].publicId");

        mockMvc.perform(delete("/posts/" + postId + "/images/" + imageId).cookie(author.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POST_EMPTY"));

        assertThat((int) JsonPath.read(detail(postId), "$.images.length()")).isEqualTo(1);
    }

    @Test
    void removerFotoDePostComTextoFunciona() throws Exception {
        String postId = createPost("{\"content\": \"Post com texto e foto\"}");
        addImage(postId);
        String imageId = JsonPath.read(detail(postId), "$.images[0].publicId");

        mockMvc.perform(delete("/posts/" + postId + "/images/" + imageId).cookie(author.cookie()))
                .andExpect(status().isNoContent());

        assertThat((int) JsonPath.read(detail(postId), "$.images.length()")).isZero();
    }

    @Test
    void limpezaDiariaApagaSoOVazioAbandonado() {
        User user = userRepository.findByUsernameIgnoreCase("fotografa");

        Long abandonado = savePost(user, "", null, null, LocalDateTime.now().minusHours(25));
        Long recente = savePost(user, "", null, null, LocalDateTime.now().minusHours(1));
        Long comTitulo =
                savePost(user, "Título", null, null, LocalDateTime.now().minusDays(3));
        Long comTexto = savePost(user, "", "Texto", null, LocalDateTime.now().minusDays(3));
        Long comFoto = savePost(
                user,
                "",
                null,
                "https://cdn.example.com/capa.jpg",
                LocalDateTime.now().minusDays(3));

        int purged = purgeEmptyPosts.purge();

        assertThat(purged).isEqualTo(1);
        assertThat(postRepository.existsById(abandonado)).isFalse();
        assertThat(postRepository.existsById(recente)).isTrue();
        assertThat(postRepository.existsById(comTitulo)).isTrue();
        assertThat(postRepository.existsById(comTexto)).isTrue();
        assertThat(postRepository.existsById(comFoto)).isTrue();
    }

    private Long savePost(User author, String title, String content, String imageURL, LocalDateTime createdAt) {
        Post post = new Post();
        post.setAuthor(author);
        post.setTitle(title);
        post.setContent(content);
        post.setImageURL(imageURL);
        post.setCreatedAt(createdAt);
        return postRepository.saveAndFlush(post).getId();
    }
}
