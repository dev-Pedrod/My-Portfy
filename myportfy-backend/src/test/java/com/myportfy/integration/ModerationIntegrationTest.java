package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.moderation.application.ModerationMaintenance;
import com.myportfy.moderation.application.ModerationService;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Denúncia e moderação (#262): denunciante anônimo, autor só é
 * notificado da consequência, fila agrupada por risco só para admin,
 * ocultação automática só em caso extremo e em modo sombra por
 * padrão, restauração em 24h sem revisão.
 */
class ModerationIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ModerationService moderationService;

    @Autowired
    private ModerationMaintenance moderationMaintenance;

    private final ObjectMapper json = new ObjectMapper();

    private LoginResult author;
    private LoginResult reporter;
    private LoginResult admin;
    private String postId;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("modauthor", "modauthor@example.com");
        reporter = registerConfirmAndLogin("modreporter", "modreporter@example.com");
        registerUser("modadmin", "modadmin@example.com");
        confirmAccount("modadmin");
        User adminUser = userRepository.findByUsernameIgnoreCase("modadmin");
        adminUser.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(adminUser);
        entityManager.flush();
        entityManager.clear();
        admin = login("modadmin");
        postId = createPost(author, "Post denunciavel moderacao");
    }

    private String createPost(LoginResult who, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"Conteudo do post\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private MvcResult report(LoginResult who, String type, String targetPublicId, String reason) throws Exception {
        return mockMvc.perform(post("/reports")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"" + type
                                + "\",\"targetPublicId\":\"" + targetPublicId
                                + "\",\"reason\":\"" + reason
                                + "\",\"details\":\"<b>detalhe</b>\"}"))
                .andReturn();
    }

    /** Denúncia de comentário pelo identificador público (#571). */
    private long reportCommentOk(LoginResult who, String commentPublicId, String reason) throws Exception {
        MvcResult result = mockMvc.perform(post("/reports")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"COMMENT\",\"targetPublicId\":\"" + commentPublicId
                                + "\",\"reason\":\"" + reason
                                + "\",\"details\":\"<b>detalhe</b>\"}"))
                .andReturn();
        assertThat(result.getResponse().getStatus()).isEqualTo(204);
        Number id = (Number) entityManager
                .createNativeQuery("select id from content_report order by id desc limit 1")
                .getSingleResult();
        return id.longValue();
    }

    private long reportOk(LoginResult who, String type, String targetPublicId, String reason) throws Exception {
        MvcResult result = report(who, type, targetPublicId, reason);
        // 204 sem corpo (#617): o id da denúncia sai do banco, não do recibo.
        assertThat(result.getResponse().getStatus()).isEqualTo(204);
        assertThat(result.getResponse().getContentAsString()).isEmpty();
        Number id = (Number) entityManager
                .createNativeQuery("select id from content_report order by id desc limit 1")
                .getSingleResult();
        return id.longValue();
    }

    private JsonNode queue() throws Exception {
        MvcResult result = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }

    private long onlyCaseId() throws Exception {
        JsonNode items = queue().get("items");
        assertThat(items.size()).isEqualTo(1);
        return items.get(0).get("id").asLong();
    }

    @Test
    void denunciarValidoDuplicadoProprioEInvalido() throws Exception {
        long firstReport = reportOk(reporter, "POST", postId, "SPAM");
        // Duplicada aberta: idempotente — 204 sem corpo e nenhuma
        // denúncia nova no banco (sem oráculo).
        MvcResult duplicate = report(reporter, "POST", postId, "SPAM");
        assertThat(duplicate.getResponse().getStatus()).isEqualTo(204);
        assertThat(duplicate.getResponse().getContentAsString()).isEmpty();
        Number reports = (Number) entityManager
                .createNativeQuery("select count(*) from content_report")
                .getSingleResult();
        assertThat(reports.longValue()).isEqualTo(1);
        assertThat(firstReport).isPositive();
        // Próprio conteúdo: 422.
        assertThat(report(author, "POST", postId, "SPAM").getResponse().getStatus())
                .isEqualTo(422);
        // Motivo inválido: 422. Alvo inexistente: 404. Sem login: 401.
        assertThat(report(reporter, "POST", postId, "NOPE").getResponse().getStatus())
                .isEqualTo(422);
        assertThat(report(reporter, "POST", "00000000-0000-0000-0000-000000000000", "SPAM")
                        .getResponse()
                        .getStatus())
                .isEqualTo(404);
        mockMvc.perform(post("/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"POST\",\"targetPublicId\":\"" + postId + "\",\"reason\":\"SPAM\"}"))
                .andExpect(status().isUnauthorized());
        // Autor não é notificado da denúncia e nada muda para ele.
        mockMvc.perform(get("/notifications/unread-count").cookie(author.cookie()))
                .andExpect(jsonPath("$.unread").value(0));
        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(false));
    }

    @Test
    void filaSoAdminAgrupadaComSnapshotEScore() throws Exception {
        reportOk(reporter, "POST", postId, "HARASSMENT");
        LoginResult second = registerConfirmAndLogin("modreporter2", "modreporter2@example.com");
        reportOk(second, "POST", postId, "HARASSMENT");

        mockMvc.perform(get("/moderation/cases").cookie(reporter.cookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/moderation/cases")).andExpect(status().isUnauthorized());

        JsonNode items = queue().get("items");
        assertThat(items.size()).isEqualTo(1);
        JsonNode item = items.get(0);
        assertThat(item.get("distinctReporters").asInt()).isEqualTo(2);
        assertThat(item.get("mostCommonReason").asText()).isEqualTo("HARASSMENT");
        assertThat(item.get("snapshot").asText()).contains("Post denunciavel moderacao");
        assertThat(item.get("scoreComponents").asText()).contains("\"severity\":4");
        assertThat(item.get("riskScore").asDouble()).isPositive();
        assertThat(item.get("shadowWouldHide").asBoolean()).isFalse();
        assertThat(item.get("targetHidden").asBoolean()).isFalse();
        // Denunciante nunca aparece na fila.
        assertThat(item.toString()).doesNotContain("modreporter");
    }

    @Test
    void ocultarSomeParaTerceirosAutorVeComAvisoENotificado() throws Exception {
        reportOk(reporter, "POST", postId, "VIOLENCE");
        long caseId = onlyCaseId();
        mockMvc.perform(post("/moderation/cases/" + caseId + "/hide")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"grave\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetHidden").value(true));

        // Link direto: 404 para terceiros/anônimo, autor vê hidden.
        mockMvc.perform(get("/posts/" + postId).cookie(reporter.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/" + postId)).andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(true));
        // Feed e busca não vazam o oculto.
        mockMvc.perform(get("/posts").cookie(reporter.cookie()))
                .andExpect(content().string(not(containsString("Post denunciavel moderacao"))));
        mockMvc.perform(get("/search").param("q", "denunciavel").cookie(reporter.cookie()))
                .andExpect(content().string(not(containsString("Post denunciavel moderacao"))));
        // Autor notificado só da consequência, sem denunciante.
        mockMvc.perform(get("/notifications").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("MODERATION")))
                .andExpect(content().string(not(containsString("modreporter"))));
        // Caso resolvido não aceita outra ação.
        mockMvc.perform(post("/moderation/cases/" + caseId + "/dismiss").cookie(admin.cookie()))
                .andExpect(status().isConflict());
        // Log registra a ação e o motivo.
        mockMvc.perform(get("/moderation/cases/" + caseId + "/log").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("HIDE")))
                .andExpect(content().string(containsString("grave")));
    }

    @Test
    void descartarFechaSemOcultarEConfiancaCai() throws Exception {
        reportOk(reporter, "POST", postId, "OTHER");
        long caseId = onlyCaseId();
        mockMvc.perform(post("/moderation/cases/" + caseId + "/dismiss").cookie(admin.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(false));
        assertThat(queue().get("items").size()).isZero();
        Number trust = (Number) entityManager
                .createNativeQuery("select trust_score from reporter_reputation"
                        + " where user_id = (select id from _user"
                        + " where username = 'modreporter')")
                .getSingleResult();
        assertThat(trust.doubleValue()).isLessThan(0.5);
    }

    @Test
    void removerApagaPostENotificaAutor() throws Exception {
        reportOk(reporter, "POST", postId, "SEXUAL");
        long caseId = onlyCaseId();
        mockMvc.perform(post("/moderation/cases/" + caseId + "/remove").cookie(admin.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(get("/notifications").cookie(author.cookie()))
                .andExpect(content().string(containsString("MODERATION")));
    }

    @Test
    void retirarDenunciaFechaCaso() throws Exception {
        long reportId = reportOk(reporter, "POST", postId, "SPAM");
        String reportPublicId = reportPublicId(reporter);
        // #757: id sequencial não endereça mais denúncia (404 para
        // qualquer um); o publicId de outro usuário também é 404.
        mockMvc.perform(delete("/reports/" + reportId).cookie(reporter.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/reports/" + reportPublicId).cookie(author.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/reports/" + reportPublicId).cookie(reporter.cookie()))
                .andExpect(status().isNoContent());
        assertThat(queue().get("items").size()).isZero();
    }

    /** #757: GET /reports/me lista só as denúncias do próprio usuário. */
    @Test
    void minhasDenunciasListaSoAsDoProprioUsuario() throws Exception {
        reportOk(reporter, "POST", postId, "SPAM");
        LoginResult other = registerConfirmAndLogin("modoutro", "modoutro@example.com");
        reportOk(other, "POST", postId, "HATE");

        String mine = mockMvc.perform(get("/reports/me").cookie(reporter.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertThat(mine).contains("\"targetType\":\"POST\"").contains("\"reason\":\"SPAM\"");
        assertThat(mine).contains("\"publicId\":\"");
        assertThat(mine).doesNotContain("\"id\":");
        assertThat(mine).doesNotContain("\"reason\":\"HATE\"");

        String theirs = mockMvc.perform(get("/reports/me").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertThat(theirs).contains("\"reason\":\"HATE\"").doesNotContain("SPAM");
    }

    /** publicId da denúncia mais recente do usuário, pela própria tela (#757). */
    private String reportPublicId(LoginResult who) throws Exception {
        String body = mockMvc.perform(get("/reports/me").cookie(who.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(body, "$[0].publicId");
    }

    @Test
    void comentarioOcultoSomeParaTerceiros() throws Exception {
        MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"comentario alvo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String commentId = json.readTree(created.getResponse().getContentAsString())
                .get("publicId")
                .asText();
        reportCommentOk(author, commentId, "HATE");
        long caseId = onlyCaseId();
        mockMvc.perform(post("/moderation/cases/" + caseId + "/hide").cookie(admin.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(content().string(not(containsString("comentario alvo"))));
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(reporter.cookie()))
                .andExpect(content().string(containsString("comentario alvo")))
                .andExpect(content().string(containsString("\"hidden\":true")));
    }

    private String commentOk(LoginResult who, String content, String parentPublicId) throws Exception {
        String body = parentPublicId == null
                ? "{\"content\":\"" + content + "\"}"
                : "{\"content\":\"" + content + "\",\"parentPublicId\":\"" + parentPublicId + "\"}";
        MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return json.readTree(created.getResponse().getContentAsString())
                .get("publicId")
                .asText();
    }

    private void hideOnlyCase() throws Exception {
        mockMvc.perform(post("/moderation/cases/" + onlyCaseId() + "/hide").cookie(admin.cookie()))
                .andExpect(status().isOk());
        // O hide é update nativo em massa: limpa o contexto para as próximas
        // requisições do teste enxergarem o hidden_at (idem simulateAutoHide).
        entityManager.flush();
        entityManager.clear();
    }

    /** #294: post oculto é inexistente para terceiro/anônimo por id. */
    @Test
    void postOcultoNaoVazaNemAceitaInteracaoPorId() throws Exception {
        String commentId = commentOk(reporter, "comentario do post oculto", null);
        commentOk(reporter, "resposta do post oculto", commentId);
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(reporter.cookie()))
                .andExpect(status().isOk());

        reportOk(reporter, "POST", postId, "VIOLENCE");
        hideOnlyCase();

        // Leituras por id: 401 para anônimo (leitura exige login,
        // #598) e 404 para terceiro logado.
        mockMvc.perform(get("/posts/" + postId + "/comments")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(reporter.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/" + postId + "/comments/" + commentId + "/replies"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts/" + postId + "/reactions")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(reporter.cookie()))
                .andExpect(status().isNotFound());
        // Interações do terceiro: 404 genérico em todas.
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"tarde demais\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"resposta tardia\"," + "\"parentPublicId\":\"" + commentId + "\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/posts/" + postId + "/reactions/me").cookie(reporter.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(reporter.cookie()))
                .andExpect(status().isNotFound());

        // Autor continua vendo e interagindo no próprio post oculto.
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("comentario do post oculto")));
        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("modreporter")));
        commentOk(author, "autor ainda comenta", null);
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(author.cookie()))
                .andExpect(status().isOk());
    }

    /** #294: comentário oculto não aceita resposta/reação de terceiro. */
    @Test
    void comentarioOcultoNaoAceitaRespostaNemReacaoDeTerceiro() throws Exception {
        String commentId = commentOk(reporter, "comentario que some", null);
        commentOk(author, "resposta visivel", commentId);
        LoginResult third = registerConfirmAndLogin("modthird", "modthird@example.com");

        reportCommentOk(author, commentId, "HATE");
        hideOnlyCase();

        mockMvc.perform(get("/posts/" + postId + "/comments/" + commentId + "/replies")
                        .cookie(third.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/" + postId + "/comments/" + commentId + "/replies"))
                .andExpect(status().isUnauthorized());
        // Nem o autor do post (terceiro quanto ao comentário) interage.
        mockMvc.perform(get("/posts/" + postId + "/comments/" + commentId + "/replies")
                        .cookie(author.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(third.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"resposta tardia\"," + "\"parentPublicId\":\"" + commentId + "\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(third.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(third.cookie()))
                .andExpect(status().isNotFound());

        // Autor do comentário continua vendo e interagindo.
        mockMvc.perform(get("/posts/" + postId + "/comments/" + commentId + "/replies")
                        .cookie(reporter.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("resposta visivel")));
        commentOk(reporter, "autor responde no proprio", commentId);
        mockMvc.perform(put("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isOk());
    }

    private void simulateAutoHide(long caseId) {
        entityManager
                .createNativeQuery("update _post set hidden_at = :when where public_id = :id")
                .setParameter("when", Instant.now())
                .setParameter("id", java.util.UUID.fromString(postId))
                .executeUpdate();
        entityManager
                .createNativeQuery("update moderation_case set auto_hidden_at = :when" + " where id = :id")
                .setParameter("when", Instant.now())
                .setParameter("id", caseId)
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();
    }

    private JsonNode hiddenQueue() throws Exception {
        MvcResult result = mockMvc.perform(
                        get("/moderation/cases").param("hidden", "true").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }

    /** #295: descartar caso auto-ocultado desoculta e notifica. */
    @Test
    void descartarAutoOcultadoRestauraConteudo() throws Exception {
        reportOk(reporter, "POST", postId, "VIOLENCE");
        long caseId = onlyCaseId();
        simulateAutoHide(caseId);
        mockMvc.perform(get("/posts/" + postId)).andExpect(status().isNotFound());

        mockMvc.perform(post("/moderation/cases/" + caseId + "/dismiss").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetHidden").value(false));

        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(false));
        assertThat(hiddenQueue().get("items").size()).isZero();
        // Autor notificado da restauração, sem denunciante.
        mockMvc.perform(get("/notifications").cookie(author.cookie()))
                .andExpect(content().string(containsString("MODERATION")))
                .andExpect(content().string(not(containsString("modreporter"))));
        // Manutenção depois não restaura de novo nem quebra.
        assertThat(moderationMaintenance.runMaintenance(Instant.now().plusSeconds(25 * 3600)))
                .isZero();
    }

    /** #295: retirada da denúncia também restaura o auto-ocultado. */
    @Test
    void retirarDenunciaAutoOcultadaRestauraConteudo() throws Exception {
        reportOk(reporter, "POST", postId, "VIOLENCE");
        simulateAutoHide(onlyCaseId());
        mockMvc.perform(delete("/reports/" + reportPublicId(reporter)).cookie(reporter.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(false));
        assertThat(hiddenQueue().get("items").size()).isZero();
    }

    /** #295: hide manual tem caminho de volta pelo caso resolvido. */
    @Test
    void restaurarAposHideManualPeloCasoResolvido() throws Exception {
        reportOk(reporter, "POST", postId, "VIOLENCE");
        long caseId = onlyCaseId();
        mockMvc.perform(post("/moderation/cases/" + caseId + "/hide").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetHidden").value(true));
        mockMvc.perform(get("/posts/" + postId)).andExpect(status().isNotFound());

        // Fora da fila de revisão, mas exposto como oculto restaurável.
        assertThat(queue().get("items").size()).isZero();
        JsonNode hiddenItems = hiddenQueue().get("items");
        assertThat(hiddenItems.size()).isEqualTo(1);
        assertThat(hiddenItems.get(0).get("id").asLong()).isEqualTo(caseId);
        assertThat(hiddenItems.get(0).get("targetHidden").asBoolean()).isTrue();
        assertThat(hiddenItems.get(0).get("mostCommonReason").asText()).isEqualTo("VIOLENCE");
        // Consulta de ocultos também é só admin.
        mockMvc.perform(get("/moderation/cases").param("hidden", "true").cookie(reporter.cookie()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/moderation/cases/" + caseId + "/restore")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"ocultado por engano\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetHidden").value(false));

        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(false));
        assertThat(hiddenQueue().get("items").size()).isZero();
        mockMvc.perform(get("/moderation/cases/" + caseId + "/log").cookie(admin.cookie()))
                .andExpect(content().string(containsString("HIDE")))
                .andExpect(content().string(containsString("RESTORE")));
        // Restaurar de novo, já visível e resolvido: 409.
        mockMvc.perform(post("/moderation/cases/" + caseId + "/restore").cookie(admin.cookie()))
                .andExpect(status().isConflict());
    }

    @Test
    void brigadingDeContasNovasNaoOcultaNemEmSombra() throws Exception {
        // Muitas contas novas denunciando grave: confiança teto 0.2 e
        // zero denunciantes confiáveis, extremo nunca dispara.
        for (int i = 0; i < 12; i++) {
            LoginResult fresh = registerConfirmAndLogin("modfresh" + i, "modfresh" + i + "@example.com");
            reportOk(fresh, "POST", postId, "VIOLENCE");
        }
        JsonNode item = queue().get("items").get(0);
        assertThat(item.get("shadowWouldHide").asBoolean()).isFalse();
        assertThat(item.get("targetHidden").asBoolean()).isFalse();
        mockMvc.perform(get("/posts/" + postId)).andExpect(status().isOk());
    }

    @Test
    void sombraRegistraExtremoSemOcultarERestauracao24h() throws Exception {
        // Denunciantes antigos e confiáveis em volume: extremo em
        // modo sombra (padrão) registra, mas não oculta.
        for (int i = 0; i < 12; i++) {
            String username = "modold" + i;
            LoginResult old = registerConfirmAndLogin(username, username + "@example.com");
            entityManager
                    .createNativeQuery("update _user set created_at = :when" + " where username = :username")
                    .setParameter("when", LocalDateTime.now().minusDays(60))
                    .setParameter("username", username)
                    .executeUpdate();
            entityManager
                    .createNativeQuery("insert into reporter_reputation (user_id,"
                            + " trust_score, actioned_count,"
                            + " dismissed_count, updated_at)"
                            + " select id, 0.900, 10, 0, :now"
                            + " from _user where username = :username")
                    .setParameter("now", Instant.now())
                    .setParameter("username", username)
                    .executeUpdate();
            entityManager.flush();
            entityManager.clear();
            reportOk(old, "POST", postId, "VIOLENCE");
        }
        JsonNode item = queue().get("items").get(0);
        assertThat(item.get("shadowWouldHide").asBoolean()).isTrue();
        assertThat(item.get("targetHidden").asBoolean()).isFalse();
        mockMvc.perform(get("/posts/" + postId)).andExpect(status().isOk());
        long caseId = item.get("id").asLong();
        mockMvc.perform(get("/moderation/cases/" + caseId + "/log").cookie(admin.cookie()))
                .andExpect(content().string(containsString("SHADOW_WOULD_HIDE")));

        // Simula auto-ocultação antiga: manutenção restaura em 24h.
        entityManager
                .createNativeQuery("update _post set hidden_at = :when where public_id = :id")
                .setParameter("when", Instant.now().minusSeconds(25 * 3600))
                .setParameter("id", java.util.UUID.fromString(postId))
                .executeUpdate();
        entityManager
                .createNativeQuery("update moderation_case set auto_hidden_at = :when" + " where id = :id")
                .setParameter("when", Instant.now().minusSeconds(25 * 3600))
                .setParameter("id", caseId)
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();
        int restored = moderationMaintenance.runMaintenance(Instant.now());
        assertThat(restored).isEqualTo(1);
        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hidden").value(false));
        mockMvc.perform(get("/moderation/cases/" + caseId + "/log").cookie(admin.cookie()))
                .andExpect(content().string(containsString("AUTO_RESTORE_24H")));
    }

    @Test
    void filaUmaQueryDeProjecao() throws Exception {
        reportOk(reporter, "POST", postId, "SPAM");
        entityManager.flush();
        entityManager.clear();
        org.hibernate.stat.Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(org.hibernate.SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        long measured = Long.MAX_VALUE;
        try {
            for (int attempt = 0; attempt < 3 && measured > 2; attempt++) {
                statistics.clear();
                mockMvc.perform(get("/moderation/cases").cookie(admin.cookie())).andExpect(status().isOk());
                measured = Math.min(measured, statistics.getPrepareStatementCount());
            }
        } finally {
            statistics.setStatisticsEnabled(false);
        }
        // Autenticação + 1 query de projeção da fila, sem N+1.
        assertThat(measured).isLessThanOrEqualTo(2);
    }

    @Test
    void alvoExcluidoFechaCasoNaManutencao() throws Exception {
        reportOk(reporter, "POST", postId, "SPAM");
        mockMvc.perform(delete("/posts/" + postId).cookie(author.cookie())).andExpect(status().isNoContent());
        moderationMaintenance.runMaintenance(Instant.now());
        assertThat(queue().get("items").size()).isZero();
    }

    /** #305: autor não edita oculto; denunciar oculto é 404 genérico. */
    @Test
    void autorNaoEditaPostOcultoEDenunciaNaoVazaExistencia() throws Exception {
        reportOk(reporter, "POST", postId, "VIOLENCE");
        hideOnlyCase();
        entityManager.flush();
        entityManager.clear();

        // Edição do autor bloqueada enquanto oculto (409).
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Editado oculto\"," + "\"content\":\"novo conteudo\"}"))
                .andExpect(status().isConflict());
        // Conteúdo original intacto para o autor.
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Post denunciavel moderacao"));
        // Denunciar post oculto: mesmo 404 de id inexistente.
        LoginResult third = registerConfirmAndLogin("modthird", "modthird@example.com");
        assertThat(report(third, "POST", postId, "SPAM").getResponse().getStatus())
                .isEqualTo(404);
        assertThat(report(third, "POST", "00000000-0000-0000-0000-000000000000", "SPAM")
                        .getResponse()
                        .getStatus())
                .isEqualTo(404);
    }

    /** #318: oculto de terceiro é 404 também em escrita/upload e
     *  não entra no contador público do perfil. */
    @Test
    void ocultoNaoVazaPorEscritaUploadNemContadorDoPerfil() throws Exception {
        reportOk(reporter, "POST", postId, "VIOLENCE");
        hideOnlyCase();
        entityManager.flush();
        entityManager.clear();
        // Escrita de terceiro: mesmo 404 do id inexistente.
        MvcResult putResult = mockMvc.perform(put("/posts/" + postId)
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"content\":\"y\"}"))
                .andReturn();
        assertThat(putResult.getResponse().getStatus())
                .as(putResult.getResponse().getContentAsString())
                .isEqualTo(404);
        mockMvc.perform(delete("/posts/" + postId).cookie(reporter.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(delete("/posts/delete-image/" + postId).cookie(reporter.cookie()))
                .andExpect(status().isNotFound());
        // Upload de comentário vinculado: 404 antes do storage.
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart(
                                "/posts/" + postId + "/comments/upload-image")
                        .file(new org.springframework.mock.web.MockMultipartFile(
                                "file", "a.jpg", "image/jpeg", new byte[] {
                                    (byte) 0xFF, (byte) 0xD8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
                                }))
                        .cookie(reporter.cookie()))
                .andExpect(status().isNotFound());
        // Contador do perfil: terceiro não conta o oculto; autor conta.
        mockMvc.perform(get("/users/modauthor/profile").cookie(reporter.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.postCount").value(0));
        mockMvc.perform(get("/users/modauthor/profile").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.postCount").value(1));
    }
}
