package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

/**
 * #598: a leitura de conteúdo exige autenticação. Feed, comentários,
 * reações, categorias e o perfil social respondem 401 ao visitante;
 * só o detalhe da publicação e o portfólio por username seguem
 * públicos (decisão de produto), além do essencial de conta.
 */
class AuthenticatedContentReadsIntegrationTest extends IntegrationTestSupport {

    @Test
    void conteudoExigeLoginEDetalheEPortfolioSeguemPublicos() throws Exception {
        LoginResult author = registerConfirmAndLogin("autor-leitura", "autor.leitura@example.com");
        String publicId = createPost(author.token(), "Post da leitura autenticada");

        String[] fechadas = {
            "/posts",
            "/posts/" + publicId + "/comments",
            "/posts/" + publicId + "/reactions",
            "/categories",
            "/users/autor-leitura/profile",
            "/users/autor-leitura/posts",
            "/users/autor-leitura/activity",
            "/users/autor-leitura/followers",
            "/users/autor-leitura/following"
        };
        for (String path : fechadas) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        }

        // Rota aposentada na #644: o lote de comentarios relevantes
        // virou campo embutido do feed; o caminho antigo cai na rota
        // publica de detalhe como um id qualquer e responde 404.
        mockMvc.perform(get("/posts/top-comments").param("ids", publicId)).andExpect(status().isNotFound());

        // Públicos por decisão: detalhe da publicação e portfólio.
        mockMvc.perform(get("/posts/" + publicId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId").value(publicId));
        mockMvc.perform(get("/templates/by-username/autor-leitura")).andExpect(status().isOk());

        // Logado, o feed volta a responder.
        mockMvc.perform(get("/posts").cookie(author.cookie())).andExpect(status().isOk());
    }

    private String createPost(String token, String title) throws Exception {
        return mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/posts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"<p>x</p>\",\"categoriesId\":[]}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }
}
