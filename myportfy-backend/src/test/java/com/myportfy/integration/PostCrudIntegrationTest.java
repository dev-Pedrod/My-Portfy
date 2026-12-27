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

import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

class PostCrudIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    private Long categoryId;
    private LoginResult author;
    private LoginResult otherUser;

    @BeforeEach
    void setUp() throws Exception {
        categoryId = categoryRepository.saveAndFlush(new Category("Geral")).getId();
        author = registerConfirmAndLogin("autora", "autora@example.com");
        otherUser = registerConfirmAndLogin("outro", "outro@example.com");
    }

    private String createPost(LoginResult login) throws Exception {
        String body =
                """
                {
                  "title": "Meu post",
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
        String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(location).isNotBlank();
        String idFromLocation = location.substring(location.lastIndexOf('/') + 1);
        // Contrato usado pelo front para o upload de imagem: o
        // publicId no corpo (#569).
        assertThat(result.getResponse().getContentAsString()).isEqualTo(idFromLocation);
        return idFromLocation;
    }

    @Test
    void autorCriaLeAtualizaEDeletaPost() throws Exception {
        String postId = createPost(author);

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Meu post"))
                .andExpect(jsonPath("$.content").value("Conteudo do post"));

        String update =
                """
                {
                  "title": "Titulo atualizado",
                  "content": "Conteudo atualizado",
                  "categoriesId": [%d]
                }
                """
                        .formatted(categoryId);
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(update))
                .andExpect(status().isOk());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Titulo atualizado"));

        mockMvc.perform(delete("/posts/" + postId).cookie(author.cookie())).andExpect(status().isNoContent());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie())).andExpect(status().isNotFound());
    }

    @Test
    void outroUsuarioNaoEditaNemDeletaPostAlheio() throws Exception {
        String postId = createPost(author);

        String update =
                """
                {
                  "title": "Invasao",
                  "content": "Conteudo invadido",
                  "categoriesId": [%d]
                }
                """
                        .formatted(categoryId);
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(otherUser.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(update))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/posts/" + postId).cookie(otherUser.cookie())).andExpect(status().isForbidden());

        // O post continua intacto para o autor.
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Meu post"));
    }

    @Test
    void payloadAntigoComDescriptionEhAceitoEIgnorado() throws Exception {
        // Cliente antigo ainda manda description (#326): o campo nao
        // existe mais no DTO, o Jackson ignora a propriedade
        // desconhecida e a resposta nao traz description.
        String postId = createPostRaw(
                author,
                """
                {
                  "title": "Post legado",
                  "content": "Conteudo legado",
                  "description": "Resumo antigo",
                  "categoriesId": [%d]
                }
                """
                        .formatted(categoryId));

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Post legado"))
                .andExpect(jsonPath("$.content").value("Conteudo legado"))
                .andExpect(jsonPath("$.description").doesNotExist());

        String update =
                """
                {
                  "title": "Post legado editado",
                  "content": "Conteudo editado",
                  "description": "Resumo antigo",
                  "categoriesId": [%d]
                }
                """
                        .formatted(categoryId);
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(update))
                .andExpect(status().isOk());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Post legado editado"))
                .andExpect(jsonPath("$.description").doesNotExist());
    }

    @Test
    void authorNoCorpoEhIgnoradoEPostNasceDoAutenticado() throws Exception {
        // #899: o campo author saiu do PostCreateRequest (era morto:
        // ninguem lia). O autor do post vem sempre do usuario
        // autenticado (CurrentUserProvider), nunca do corpo — cliente
        // que ainda manda author e ignorado como propriedade
        // desconhecida, no mesmo desenho do description (#326).
        String postId = createPostRaw(
                author,
                """
                {
                  "title": "Post com author no corpo",
                  "content": "Conteudo",
                  "author": {"username": "outro"},
                  "categoriesId": [%d]
                }
                """
                        .formatted(categoryId));

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.author.username").value("autora"));
    }

    @Test
    void criarPostSemTokenEhNegado() throws Exception {
        mockMvc.perform(post("/posts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"x\", \"content\": \"y\"}"))
                .andExpect(status().isUnauthorized());
    }

    private String createPostRaw(LoginResult login, String body) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(location).isNotBlank();
        return location.substring(location.lastIndexOf('/') + 1);
    }

    @Test
    void criarPostSemCategoriaUsaCategoriaBase() throws Exception {
        // Mesmo sem nenhuma categoria semeada (banco de producao), o post
        // deve ser criado e a categoria base "Geral" criada/usada.
        categoryRepository.deleteAll();

        String postId = createPostRaw(author, "{\"title\": \"Sem categoria\", \"content\": \"Conteudo\"}");

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].name").value("Geral"));
        assertThat(categoryRepository.findFirstByNameIgnoreCase("Geral")).isPresent();
    }

    @Test
    void criarPostComCategoriaValidaUsaAEscolhida() throws Exception {
        Long tecnologiaId =
                categoryRepository.saveAndFlush(new Category("Tecnologia")).getId();

        String postId = createPostRaw(
                author,
                """
                {"title": "Tech", "content": "Conteudo", "categoriesId": [%d]}
                """
                        .formatted(tecnologiaId));

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].name").value("Tecnologia"));
    }

    @Test
    void criarPostComCategoriaInexistenteNaoQuebra() throws Exception {
        String postId = createPostRaw(
                author,
                """
                {"title": "Invalida", "content": "Conteudo", "categoriesId": [999999]}
                """);

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].name").value("Geral"));
    }

    @Test
    void feedAutenticadoComSearchVazioListaPostsExistentes() throws Exception {
        createPost(author);

        // Front omite search vazio, mas clientes podem mandar search=:
        // nenhum dos dois pode quebrar a listagem.
        mockMvc.perform(get("/posts").cookie(author.cookie()).param("sort", "createdAt,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Meu post"));
        mockMvc.perform(get("/posts")
                        .cookie(author.cookie())
                        .param("search", "")
                        .param("sort", "createdAt,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
        mockMvc.perform(get("/posts")
                        .cookie(author.cookie())
                        .param("search", "   ")
                        .param("sort", "createdAt,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
    }

    private MockMultipartFile pngFile() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "post.png", "image/png", out.toByteArray());
    }

    // #755: a rota legada /posts/upload-image/{postId} saiu; a falha de
    // upload é exercitada pelo fluxo vigente, o da galeria.
    @Test
    void falhaDeUploadNaoApagaPostCriado() throws Exception {
        String postId = createPost(author);
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenThrow(new com.myportfy.shared.domain.FileException(
                        "Upload de imagens não está configurado no servidor (S3_BUCKET ausente).",
                        com.myportfy.shared.domain.FileException.IMAGE_STORAGE_NOT_CONFIGURED));

        mockMvc.perform(multipart("/posts/" + postId + "/images")
                        .file(pngFile())
                        .cookie(author.cookie()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("IMAGE_STORAGE_NOT_CONFIGURED"))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("não está configurado")));

        // Post permanece, sem imagem.
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Meu post"))
                .andExpect(jsonPath("$.images.length()").value(0))
                .andExpect(jsonPath("$.imageURL").doesNotExist());
        mockMvc.perform(get("/posts").cookie(author.cookie()).param("sort", "createdAt,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
    }
}
