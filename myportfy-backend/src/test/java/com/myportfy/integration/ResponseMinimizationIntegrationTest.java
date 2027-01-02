package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Minimização, rodada 1 — excessos simples (#926): as respostas
 * devolviam 32 campos sem consumidor no front (auditoria em
 * {@code minimizacao-r1.md}). Estes testes fixam o conjunto de chaves
 * das superfícies podadas: campo removido não volta, campo que é
 * fonte interna de cursor continua fora do JSON, ação de moderação
 * responde 204 sem corpo e o token cru não sai mais no cabeçalho
 * {@code Authorization} do login/refresh (o front é cookie-only).
 */
class ResponseMinimizationIntegrationTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";

    private static final Set<String> COMENTARIO = Set.of(
            "publicId",
            "parentPublicId",
            "depth",
            "content",
            "imageUrl",
            "author",
            "createdAt",
            "editedAt",
            "deleted",
            "replyCount",
            "reactionCount",
            "myReaction",
            "reactionSummary",
            "replyTo",
            "hidden");

    private static final Set<String> COMENTARIO_DA_ATIVIDADE = Set.of(
            "publicId",
            "content",
            "imageUrl",
            "author",
            "createdAt",
            "replyCount",
            "reactionCount",
            "myReaction",
            "reactionSummary");

    private static final Set<String> AUTOR_SEM_PUBLIC_ID =
            Set.of("username", "fullName", "profilePictureURL", "gender");

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private CategoryRepository categoryRepository;

    private Set<String> keys(JsonNode node) {
        Set<String> names = new HashSet<>();
        node.fieldNames().forEachRemaining(names::add);
        return names;
    }

    private JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private void darFoto(String username) {
        User user = userRepository.findByUsernameIgnoreCase(username);
        user.setProfilePictureURL("https://img.example/" + username + ".png");
        userRepository.saveAndFlush(user);
        entityManager.clear();
    }

    private String createPost(LoginResult author, String body) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return created.getResponse().getContentAsString();
    }

    private MvcResult comment(LoginResult author, String postId, String content) throws Exception {
        return mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(content))
                .andExpect(status().isCreated())
                .andReturn();
    }

    @Test
    void comentarioSemPostPublicIdSemReactedByMeEReplyToSoComUsername() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min2-autor", "min2-autor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("min2-comenta", "min2-comenta@example.com");
        String postId = createPost(autor, "{\"title\":\"Post\",\"content\":\"Conteudo\"}");
        MvcResult raiz = comment(comentarista, postId, "{\"content\":\"raiz\"}");
        String raizId = body(raiz).get("publicId").asText();

        MvcResult lista = mockMvc.perform(get("/posts/" + postId + "/comments").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(lista).get("items").get(0))).isEqualTo(COMENTARIO);

        MvcResult resposta = comment(autor, postId, "{\"content\":\"resposta\",\"parentPublicId\":\"" + raizId + "\"}");
        assertThat(keys(body(resposta).get("replyTo"))).isEqualTo(Set.of("username"));
    }

    @Test
    void quemReagiuSemCreatedAtELoteSemCodeNemReactedByMe() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min2-qautor", "min2-qautor@example.com");
        LoginResult reagente = registerConfirmAndLogin("min2-reagente", "min2-reagente@example.com");
        String postId = createPost(autor, "{\"title\":\"Post\",\"content\":\"Conteudo\"}");

        MvcResult lote = reactToPostViaBatch(reagente, postId, CORACAO)
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(lote).get("results").get(0)))
                .isEqualTo(Set.of("target", "id", "status", "reactionCount", "type", "reactionSummary"));

        MvcResult quemReagiu = mockMvc.perform(
                        get("/posts/" + postId + "/reactions").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(quemReagiu).get("items").get(0))).isEqualTo(Set.of("user", "emoji"));
    }

    @Test
    void loteDeFollowsSemCodeEListaSemFollowedAt() throws Exception {
        LoginResult seguidor = registerConfirmAndLogin("min2-seguidor", "min2-seguidor@example.com");
        LoginResult alvo = registerConfirmAndLogin("min2-alvo", "min2-alvo@example.com");
        darFoto("min2-alvo");

        MvcResult lote = followBatchCall(seguidor, alvo.userId(), true)
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(lote).get("results").get(0)))
                .isEqualTo(Set.of("userId", "status", "following", "followerCount"));

        MvcResult seguindo = mockMvc.perform(
                        get("/users/min2-seguidor/following").cookie(seguidor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(seguindo).get("items").get(0)))
                .isEqualTo(Set.of(
                        "publicId",
                        "username",
                        "fullName",
                        "profilePictureURL",
                        "gender",
                        "avatarChoice",
                        "followedByMe",
                        "mutedByMe",
                        "blockedByMe"));
    }

    @Test
    void favoritoSoComOEstadoECategoriaDoPostSoComONome() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min2-fautor", "min2-fautor@example.com");
        LoginResult leitor = registerConfirmAndLogin("min2-fleitor", "min2-fleitor@example.com");
        Long categoriaId =
                categoryRepository.saveAndFlush(new Category("Geral 926")).getId();
        String postId = createPost(
                autor, "{\"title\":\"Post\",\"content\":\"Conteudo\",\"categoriesId\":[" + categoriaId + "]}");

        MvcResult favorito = mockMvc.perform(
                        put("/posts/" + postId + "/favorite").cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(favorito))).isEqualTo(Set.of("favoritedByMe"));

        MvcResult detalhe = mockMvc.perform(get("/posts/" + postId).cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(detalhe).get("categories").get(0))).isEqualTo(Set.of("name"));
    }

    @Test
    void silenciarEbloquearSoComOEstadoEListaSemSince() throws Exception {
        LoginResult eu = registerConfirmAndLogin("min2-eu", "min2-eu@example.com");
        registerConfirmAndLogin("min2-outro", "min2-outro@example.com");

        MvcResult mudo = mockMvc.perform(put("/users/min2-outro/mute")
                        .cookie(eu.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"duration\":\"SEVEN_DAYS\"}"))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(mudo))).isEqualTo(Set.of("mutedByMe"));

        MvcResult lista = mockMvc.perform(get("/users/me/muted").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode item = body(lista).get("items").get(0);
        assertThat(keys(item)).doesNotContain("since");
        assertThat(item.has("muteExpiresAt")).isTrue();

        MvcResult bloqueio = mockMvc.perform(put("/users/min2-outro/block").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(bloqueio))).isEqualTo(Set.of("blockedByMe"));
    }

    @Test
    void buscaSemEcoDaQueryESemSizeDaPagina() throws Exception {
        LoginResult leitor = registerConfirmAndLogin("min2-buscador", "min2-buscador@example.com");
        registerConfirmAndLogin("min2-achado", "min2-achado@example.com");

        MvcResult busca = mockMvc.perform(get("/search")
                        .param("q", "min2-achado")
                        .param("type", "users")
                        .cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode corpo = body(busca);
        assertThat(keys(corpo)).isEqualTo(Set.of("users", "posts", "portfolios"));
        assertThat(keys(corpo.get("users"))).isEqualTo(Set.of("content", "page", "hasNext"));
    }

    @Test
    void contaSemGenderDescriptionSugestaoSemFotoEDisponibilidadeSemEco() throws Exception {
        LoginResult eu = registerConfirmAndLogin("min2-conta", "min2-conta@example.com");
        registerConfirmAndLogin("min2-sugerido", "min2-sugerido@example.com");
        darFoto("min2-sugerido");

        MvcResult me = mockMvc.perform(get("/users/me").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        // Desde a #1128 o /users/me devolve genderDescription quando
        // a conta tem o texto salvo (a edição de perfil o lê); esta
        // conta não tem texto nenhum, então o NON_NULL omite o campo.
        assertThat(body(me).has("genderDescription")).isFalse();
        assertThat(body(me).has("gender")).isTrue();

        MvcResult sugestoes = mockMvc.perform(
                        get("/users/suggestions").param("q", "min2-sug").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(sugestoes).get(0))).isEqualTo(Set.of("publicId", "username", "fullName"));

        MvcResult disponibilidade = mockMvc.perform(
                        get("/users/username-availability").param("username", "nome-livre-926"))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(keys(body(disponibilidade))).isEqualTo(Set.of("available"));
    }

    @Test
    void portfolioSemSortOrderNasSecoesENosItens() throws Exception {
        LoginResult dona = registerConfirmAndLogin("min2-dona", "min2-dona@example.com");

        MvcResult portfolio = mockMvc.perform(get("/templates/me").cookie(dona.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode sections = body(portfolio).get("sections");
        assertThat(sections.size()).isPositive();
        for (JsonNode section : sections) {
            assertThat(section.has("sortOrder")).isFalse();
            for (JsonNode item : section.get("items")) {
                assertThat(item.has("sortOrder")).isFalse();
            }
        }
    }

    @Test
    void atividadeComComentarioEnxutoEAutorSemPublicId() throws Exception {
        LoginResult autor = registerConfirmAndLogin("min2-pautor", "min2-pautor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("min2-pcomenta", "min2-pcomenta@example.com");
        darFoto("min2-pcomenta");
        String postId = createPost(autor, "{\"title\":\"Post\",\"content\":\"Conteudo\"}");
        comment(comentarista, postId, "{\"content\":\"comentei\"}");

        MvcResult atividade = mockMvc.perform(
                        get("/users/min2-pcomenta/activity").cookie(comentarista.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode comentario = null;
        for (JsonNode item : body(atividade).get("items")) {
            if (item.get("comment") != null && !item.get("comment").isNull()) {
                comentario = item.get("comment");
            }
        }
        assertThat(comentario).isNotNull();
        assertThat(keys(comentario)).isEqualTo(COMENTARIO_DA_ATIVIDADE);
        assertThat(keys(comentario.get("author"))).isEqualTo(AUTOR_SEM_PUBLIC_ID);
    }

    @Test
    void moderacaoComponentesSemFatoresEAcaoSemCorpo() throws Exception {
        LoginResult denunciante = registerConfirmAndLogin("min2-denunciante", "min2-denunciante@example.com");
        LoginResult autor = registerConfirmAndLogin("min2-mautor", "min2-mautor@example.com");
        registerUser("min2-admin", "min2-admin@example.com");
        confirmAccount("min2-admin");
        User adminUser = userRepository.findByUsernameIgnoreCase("min2-admin");
        adminUser.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(adminUser);
        entityManager.clear();
        LoginResult admin = login("min2-admin");
        String postId = createPost(autor, "{\"title\":\"Post\",\"content\":\"Conteudo\"}");

        mockMvc.perform(post("/reports")
                        .cookie(denunciante.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"POST\",\"targetPublicId\":\"" + postId
                                + "\",\"reason\":\"SPAM\",\"details\":\"spam\"}"))
                .andExpect(status().isNoContent());

        MvcResult fila = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode caso = body(fila).get("items").get(0);
        JsonNode componentes = objectMapper.readTree(caso.get("scoreComponents").asText());
        assertThat(keys(componentes))
                .isEqualTo(Set.of(
                        "severity",
                        "averageTrust",
                        "trustedReporters",
                        "distinctReporters",
                        "reportsLastHour",
                        "reach",
                        "priorActionedCases"));

        String casePublicId = caso.get("publicId").asText();
        MvcResult acao = mockMvc.perform(post("/moderation/cases/" + casePublicId + "/dismiss")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"sem merito\"}"))
                .andExpect(status().isNoContent())
                .andReturn();
        assertThat(acao.getResponse().getContentAsString()).isEmpty();
    }

    @Test
    void refreshSemHeaderAuthorization() throws Exception {
        LoginResult login = registerConfirmAndLogin("min2-refresh", "min2-refresh@example.com");

        MvcResult refresh = mockMvc.perform(post("/auth/refresh-token")
                        .header("X-Requested-With", "XMLHttpRequest")
                        .cookie(login.refreshCookie()))
                .andExpect(status().isNoContent())
                .andReturn();
        assertThat(refresh.getResponse().getHeader("Authorization")).isNull();
    }

    @Test
    void resetEReativacaoSemTextoFixoNoCorpo() throws Exception {
        registerUser("min2-reset", "min2-reset@example.com");
        User resetUser = userRepository.findByUsernameIgnoreCase("min2-reset");
        String resetToken = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                resetToken, LocalDateTime.now().plusMinutes(20), resetUser, TokenPurpose.PASSWORD_RESET));
        MvcResult reset = mockMvc.perform(put("/users/reset-password")
                        .param("token", resetToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"password\":\"NovaSenha@123\",\"confirmPassword\":\"NovaSenha@123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(reset.getResponse().getContentAsString()).isEmpty();

        LoginResult volta = registerConfirmAndLogin("min2-volta", "min2-volta@example.com");
        mockMvc.perform(delete("/users/" + volta.userId()).cookie(volta.cookie()))
                .andExpect(status().isNoContent());
        String reactivationToken = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                reactivationToken,
                LocalDateTime.now().plusHours(1),
                "min2-volta@example.com",
                TokenPurpose.ACCOUNT_REACTIVATION));
        MvcResult reativacao = mockMvc.perform(post("/users/reactivate-user").param("token", reactivationToken))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(reativacao.getResponse().getContentAsString()).isEmpty();
    }
}
