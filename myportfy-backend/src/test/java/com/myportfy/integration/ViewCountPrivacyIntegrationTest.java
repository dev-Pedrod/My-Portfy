package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Privacidade do contador de visualizações (#852): o padrão da
 * conta nasce ONLY_AUTHOR (V57), o override de três estados do
 * post vence a conta, e quem não pode ver recebe o campo ausente
 * (null) em todas as superfícies — feed, detalhe (inclusive
 * anônimo), posts do perfil e salvos. O contador interno segue
 * alimentando a relevância; muda só a exposição.
 */
class ViewCountPrivacyIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult viewer;
    private String postA;
    private String postB;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("autor852", "autor852@example.com");
        viewer = registerConfirmAndLogin("leitor852", "leitor852@example.com");
        postA = createPost(author, "Privacidade852 alfa", null);
        postB = createPost(author, "Privacidade852 beta", null);
        impressions(viewer, postA, postB);
    }

    private String createPost(LoginResult who, String title, String extraField) throws Exception {
        String body = "{\"title\":\"" + title + "\",\"content\":\"Conteudo\""
                + (extraField == null ? "" : "," + extraField) + "}";
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString().trim();
    }

    private void impressions(LoginResult who, String... publicIds) throws Exception {
        StringBuilder body = new StringBuilder("{\"postIds\":[");
        for (int i = 0; i < publicIds.length; i++) {
            if (i > 0) body.append(',');
            body.append('"').append(publicIds[i]).append('"');
        }
        body.append("]}");
        mockMvc.perform(post("/posts/impressions")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body.toString()))
                .andExpect(status().isNoContent());
    }

    private void updatePost(String publicId, String extraField) throws Exception {
        String body = "{\"title\":\"Privacidade852\",\"content\":\"Conteudo\""
                + (extraField == null ? "" : "," + extraField) + "}";
        mockMvc.perform(put("/posts/" + publicId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
    }

    private void setAccountVisibility(String visibility) throws Exception {
        mockMvc.perform(put("/users/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Autor Teste\",\"viewCountVisibility\":\"" + visibility + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCountVisibility").value(visibility));
    }

    @Test
    void contaNovaNasceOnlyAuthorEAutorVeOProprioContador() throws Exception {
        // O padrão novo vale já no cadastro (V57 + default da conta).
        mockMvc.perform(get("/users/me").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCountVisibility").value("ONLY_AUTHOR"));

        // Autor vê o próprio contador no detalhe e no feed.
        mockMvc.perform(get("/posts/" + postA).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));
        mockMvc.perform(get("/posts").param("search", "Privacidade852 alfa").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].viewCount").value(1));
    }

    @Test
    void outroUsuarioNaoRecebeContadorEmNenhumaSuperficie() throws Exception {
        // Detalhe.
        mockMvc.perform(get("/posts/" + postA).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").doesNotExist());
        // Feed.
        mockMvc.perform(get("/posts").param("search", "Privacidade852 alfa").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].viewCount").doesNotExist());
        // Posts do perfil do autor.
        mockMvc.perform(get("/users/autor852/posts").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].viewCount").doesNotExist())
                .andExpect(jsonPath("$.items[1].viewCount").doesNotExist());
        // Salvos de quem salvou.
        mockMvc.perform(put("/posts/" + postA + "/favorite").cookie(viewer.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/favorites").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].viewCount").doesNotExist());
    }

    @Test
    void overridePublicLiberaSoNaquelePost() throws Exception {
        updatePost(postA, "\"viewCountVisibilityOverride\":\"PUBLIC\"");

        // O autor enxerga o override cru no próprio post; o leitor, não.
        mockMvc.perform(get("/posts/" + postA).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCountVisibilityOverride").value("PUBLIC"));
        mockMvc.perform(get("/posts/" + postA).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1))
                .andExpect(jsonPath("$.viewCountVisibilityOverride").doesNotExist());
        // O outro post do mesmo autor segue sem contador para o leitor.
        mockMvc.perform(get("/posts/" + postB).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").doesNotExist());
    }

    @Test
    void overrideNaCriacaoJaNasceValendo() throws Exception {
        String postC = createPost(author, "Privacidade852 gama", "\"viewCountVisibilityOverride\":\"PUBLIC\"");
        impressions(viewer, postC);
        mockMvc.perform(get("/posts/" + postC).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));
    }

    @Test
    void overrideOnlyAuthorComContaPublicOcultaSoNaquelePost() throws Exception {
        setAccountVisibility("PUBLIC");
        updatePost(postB, "\"viewCountVisibilityOverride\":\"ONLY_AUTHOR\"");

        mockMvc.perform(get("/posts/" + postA).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));
        mockMvc.perform(get("/posts/" + postB).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").doesNotExist());
        // O autor continua vendo o dele.
        mockMvc.perform(get("/posts/" + postB).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));
    }

    @Test
    void anonimoNoDetalheSoVeContadorQuandoEfetivaPublic() throws Exception {
        mockMvc.perform(get("/posts/" + postA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").doesNotExist());

        updatePost(postA, "\"viewCountVisibilityOverride\":\"PUBLIC\"");
        mockMvc.perform(get("/posts/" + postA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));
    }

    @Test
    void putSemOverrideMantemENullExplicitoVoltaASeguirAConta() throws Exception {
        updatePost(postA, "\"viewCountVisibilityOverride\":\"PUBLIC\"");
        // PUT sem o campo: mantém o override.
        updatePost(postA, null);
        mockMvc.perform(get("/posts/" + postA).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").value(1));

        // PUT com null explícito: limpa o override e volta a conta
        // (ONLY_AUTHOR) — o leitor perde o contador de novo.
        updatePost(postA, "\"viewCountVisibilityOverride\":null");
        mockMvc.perform(get("/posts/" + postA).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCountVisibilityOverride").doesNotExist());
        mockMvc.perform(get("/posts/" + postA).cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount").doesNotExist());
    }
}
