package com.myportfy.integration;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.media.application.ImageStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #748: a imageUrl de comentário só pode ser URL de
 * upload dos provedores de storage. Host arbitrário (pixel de
 * rastreamento, mídia fora da moderação) é recusado com 422 e nada é
 * persistido; a URL que o upload devolve segue aceita.
 */
class CommentImageUrlIntegrationTest extends IntegrationTestSupport {

    private static final String OWN_URL = "https://meu-bucket.s3.sa-east-1.amazonaws.com/comments/foto.jpg";
    private static final String EXTERNAL_URL = "https://tracker.example.com/pixel.png";

    @MockitoBean
    private ImageStorageService storage;

    @Autowired
    private PostCommentRepository commentRepository;

    @BeforeEach
    void stubStorage() {
        lenient()
                .when(storage.isStorageUrl(anyString()))
                .thenAnswer(invocation -> OWN_URL.equals(invocation.getArgument(0)));
    }

    private String createPost(LoginResult author) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    @Test
    void imageUrlDeHostExternoEhRecusadaENadaPersiste() throws Exception {
        LoginResult author = registerConfirmAndLogin("imgurlautor", "imgurlautor@example.com");
        String postId = createPost(author);

        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"olha\",\"imageUrl\":\"" + EXTERNAL_URL + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("COMMENT_IMAGE_INVALID"));

        org.assertj.core.api.Assertions.assertThat(commentRepository.count()).isZero();
    }

    @Test
    void imageUrlDoStorageEhAceita() throws Exception {
        LoginResult author = registerConfirmAndLogin("imgurlok", "imgurlok@example.com");
        String postId = createPost(author);

        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"com foto\",\"imageUrl\":\"" + OWN_URL + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrl").value(OWN_URL));

        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].imageUrl").value(OWN_URL));
    }
}
