package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.User;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Minimização da projeção de autor (#925): o objeto de usuário aninhado em
 * reações, posts, comentários e notificações devolvia a data de criação da
 * conta do autor ({@code createdAt}) e as flags de relação
 * {@code followedByMe}/{@code mutedByMe}/{@code blockedByMe} em superfícies
 * onde o front não lê nenhum deles (auditoria em
 * {@code minimizacao-r1.md}). Estes testes fixam o conjunto EXATO de chaves
 * do objeto aninhado por superfície: sem {@code createdAt} e sem flags onde
 * não há consumidor; o feed mantém só {@code followedByMe} (botão Seguir das
 * sugestões), e perfil público e busca mantêm as três flags (menu/botão
 * reais). {@code gender} fica: o front o usa para o avatar padrão.
 */
class AuthorProjectionMinimizationIntegrationTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";

    /** Chaves do autor enxuto: identidade + avatar (foto ou padrão por gênero). */
    private static final Set<String> AUTOR_ENXUTO =
            Set.of("publicId", "username", "fullName", "profilePictureURL", "gender");

    /** No feed o autor carrega também o estado de seguir (sugestões com FollowButton). */
    private static final Set<String> AUTOR_DO_FEED =
            Set.of("publicId", "username", "fullName", "profilePictureURL", "gender", "followedByMe");

    /** Ator da notificação: nem o publicId sai (#926) — a navegação é pelo username. */
    private static final Set<String> ATOR_DA_NOTIFICACAO =
            Set.of("username", "fullName", "profilePictureURL", "gender");

    private final ObjectMapper objectMapper = new ObjectMapper();

    private Set<String> keys(JsonNode node) {
        Set<String> names = new HashSet<>();
        node.fieldNames().forEachRemaining(names::add);
        return names;
    }

    private JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    /** Foto preenchida para o {@code profilePictureURL} entrar no conjunto de chaves. */
    private void darFoto(String username) {
        User user = userRepository.findByUsernameIgnoreCase(username);
        user.setProfilePictureURL("https://img.example/" + username + ".png");
        userRepository.saveAndFlush(user);
        entityManager.clear();
    }

    private String createPost(LoginResult author) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return created.getResponse().getContentAsString();
    }

    private String comment(LoginResult author, String postId, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    @Test
    void quemReagiuDevolveUsuarioSemCreatedAtNemFlags() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min-autor", "min-autor@example.com");
        LoginResult reagente = registerConfirmAndLogin("min-reagente", "min-reagente@example.com");
        darFoto("min-reagente");
        String postId = createPost(autor);
        reactToPostViaBatch(reagente, postId, CORACAO).andExpect(status().isOk());

        MvcResult result = mockMvc.perform(
                        get("/posts/" + postId + "/reactions").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode user = body(result).get("items").get(0).get("user");
        assertThat(keys(user)).isEqualTo(AUTOR_ENXUTO);
    }

    @Test
    void feedDevolveAutorSemCreatedAtNemMudoBloqueioMasComSeguido() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min-fautor", "min-fautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("min-fleitor", "min-fleitor@example.com");
        darFoto("min-fautor");
        String postId = createPost(autor);

        MvcResult result = mockMvc.perform(get("/posts").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode author = null;
        for (JsonNode post : body(result).get("content")) {
            if (postId.equals(post.get("publicId").asText())) {
                author = post.get("author");
            }
        }
        assertThat(author).isNotNull();
        assertThat(keys(author)).isEqualTo(AUTOR_DO_FEED);
        assertThat(author.get("followedByMe").asBoolean()).isFalse();
    }

    @Test
    void detalheSalvosEPostsDoPerfilDevolvemAutorEnxuto() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min-dautor", "min-dautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("min-dleitor", "min-dleitor@example.com");
        darFoto("min-dautor");
        String postId = createPost(autor);

        MvcResult detalhe = mockMvc.perform(get("/posts/" + postId).cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(detalhe).get("author"))).isEqualTo(AUTOR_ENXUTO);

        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(leitor.cookie()))
                .andExpect(status().isOk());
        MvcResult salvos = mockMvc.perform(get("/posts/favorites").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(salvos).get("items").get(0).get("author"))).isEqualTo(AUTOR_ENXUTO);

        MvcResult perfil = mockMvc.perform(get("/users/min-dautor/posts").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(perfil).get("items").get(0).get("author"))).isEqualTo(AUTOR_ENXUTO);
    }

    @Test
    void comentariosDevolvemAutorEnxuto() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min-cautor", "min-cautor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("min-comenta", "min-comenta@example.com");
        darFoto("min-comenta");
        String postId = createPost(autor);
        comment(comentarista, postId, "comentario");

        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(keys(body(result).get("items").get(0).get("author"))).isEqualTo(AUTOR_ENXUTO);
    }

    @Test
    void notificacoesDevolvemAtorEnxuto() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min-nautor", "min-nautor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("min-ncomenta", "min-ncomenta@example.com");
        darFoto("min-ncomenta");
        String postId = createPost(autor);
        comment(comentarista, postId, "avisa o autor");

        // A notificação nasce em listener AFTER_COMMIT: commita a
        // transação do teste para ela existir de verdade.
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            MvcResult result = mockMvc.perform(get("/notifications").cookie(autor.cookie()))
                    .andExpect(status().isOk())
                    .andReturn();
            JsonNode actor = null;
            for (JsonNode item : body(result).get("items")) {
                if ("min-ncomenta".equals(item.get("actor").get("username").asText())) {
                    actor = item.get("actor");
                }
            }
            assertThat(actor).isNotNull();
            assertThat(keys(actor)).isEqualTo(ATOR_DA_NOTIFICACAO);
        } finally {
            TestTransaction.start();
        }
    }

    @Test
    void perfilPublicoEBuscaMantemAsFlagsDeRelacao() throws Exception {
        registerConfirmAndLogin("min-pautor", "min-pautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("min-pleitor", "min-pleitor@example.com");

        MvcResult perfil = mockMvc.perform(get("/users/min-pautor/profile").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode profile = body(perfil);
        assertThat(profile.has("followedByMe")).isTrue();
        assertThat(profile.has("mutedByMe")).isTrue();
        assertThat(profile.has("blockedByMe")).isTrue();

        MvcResult busca = mockMvc.perform(get("/search")
                        .param("q", "min-pautor")
                        .param("type", "users")
                        .cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode user = body(busca).get("users").get("content").get(0);
        assertThat(user.has("followedByMe")).isTrue();
        assertThat(user.has("mutedByMe")).isTrue();
        assertThat(user.has("blockedByMe")).isTrue();
    }
}
