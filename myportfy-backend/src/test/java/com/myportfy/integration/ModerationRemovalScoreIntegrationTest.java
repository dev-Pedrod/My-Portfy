package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #842: remover comentário pela moderação fazia o
 * soft-delete e decrementava o {@code comment_count}, mas não
 * sincronizava a escada de profundidade do autor — diferente da
 * exclusão normal ({@code PostCommentService.delete}), que chama
 * {@code views.commentChanged(...)}. Para autor ativo, o +4 de
 * "comentou" no {@code engagement_score} e a flag {@code commented}
 * da linha {@code post_view} ficavam para sempre, mesmo sem nenhum
 * comentário vivo dele no post. A remoção por moderação sincroniza
 * como o caminho normal, mantendo a guarda da #833 para autor
 * desativado (contribuição já revertida na desativação: moderar não
 * subtrai de novo).
 */
class ModerationRemovalScoreIntegrationTest extends IntegrationTestSupport {

    private final ObjectMapper json = new ObjectMapper();

    @Autowired
    private NotificationRepository notificationRepository;

    private record Counters(int reactions, int comments, int views, int favorites, int score) {}

    @Test
    void moderarUnicoComentarioDeAutorAtivoZeraContribuicao() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c842autor", "c842autor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("c842comenta", "c842comenta@example.com");
        LoginResult denunciante = registerConfirmAndLogin("c842denuncia", "c842denuncia@example.com");
        LoginResult admin = admin("c842admin", "c842admin@example.com");
        String postId = createPost(autor);

        String comentario = comment(comentarista, postId, "comentario do comentarista", null);
        // Linha de base: comentarista soma 4 na escada (só "comentou").
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 1, 0, 4));
        assertThat(commentedFlag("c842comenta", postId)).isTrue();

        removeByModeration(denunciante, admin, comentario);

        // Sem a correção, o score ficava em 4 e a flag marcada.
        assertThat(counters(postId)).isEqualTo(new Counters(0, 0, 1, 0, 0));
        assertThat(commentedFlag("c842comenta", postId)).isFalse();
        assertThat(commentDeletedAt(comentario)).isNotNull();
    }

    @Test
    void moderarUmComentarioComOutroVivoMantemFlagEScore() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c842dono", "c842dono@example.com");
        LoginResult comentarista = registerConfirmAndLogin("c842fala", "c842fala@example.com");
        LoginResult denunciante = registerConfirmAndLogin("c842avisa", "c842avisa@example.com");
        LoginResult admin = admin("c842gestor", "c842gestor@example.com");
        String postId = createPost(autor);

        String raizDoAutor = comment(autor, postId, "raiz do autor", null);
        String raizModerada = comment(comentarista, postId, "raiz do comentarista", null);
        // A resposta do comentarista à raiz do autor também é
        // comentário vivo dele no post: a flag é por autor/post,
        // não por comentário.
        comment(comentarista, postId, "resposta do comentarista", raizDoAutor);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 3, 1, 0, 4));
        assertThat(commentedFlag("c842fala", postId)).isTrue();

        removeByModeration(denunciante, admin, raizModerada);

        // Sai só o comentário moderado do contador; a contribuição
        // fica, porque a resposta segue viva.
        assertThat(counters(postId)).isEqualTo(new Counters(0, 2, 1, 0, 4));
        assertThat(commentedFlag("c842fala", postId)).isTrue();
        assertThat(commentDeletedAt(raizModerada)).isNotNull();
    }

    @Test
    void moderarComentarioDeAutorDesativadoNaoSubtraiEmDobro() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c842posto", "c842posto@example.com");
        LoginResult comentarista = registerConfirmAndLogin("c842saiu", "c842saiu@example.com");
        LoginResult denunciante = registerConfirmAndLogin("c842viu", "c842viu@example.com");
        LoginResult admin = admin("c842chefe", "c842chefe@example.com");
        String postId = createPost(autor);

        String comentario = comment(comentarista, postId, "comentario de quem vai sair", null);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 1, 0, 4));

        // Desativar já reverteu tudo (#833): moderar o comentário
        // dele não pode subtrair de novo (contador iria a -1).
        mockMvc.perform(delete("/users/" + comentarista.userId()).cookie(comentarista.cookie()))
                .andExpect(status().isNoContent());
        assertThat(counters(postId)).isEqualTo(new Counters(0, 0, 0, 0, 0));

        removeByModeration(denunciante, admin, comentario);

        assertThat(counters(postId)).isEqualTo(new Counters(0, 0, 0, 0, 0));
        assertThat(commentDeletedAt(comentario)).isNotNull();
    }

    // #1223: a notificação da remoção carrega o desfecho REMOVED no
    // groupKey; antes ela reusava o grupo da ocultação e o e-mail
    // dizia "ocultado ou restaurado" para um conteúdo removido.
    @Test
    void remocaoNotificaComDesfechoRemovido() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c1223autor", "c1223autor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("c1223comenta", "c1223comenta@example.com");
        LoginResult denunciante = registerConfirmAndLogin("c1223denuncia", "c1223denuncia@example.com");
        LoginResult admin = admin("c1223admin", "c1223admin@example.com");
        String postId = createPost(autor);
        String comentario = comment(comentarista, postId, "comentario removido", null);

        removeByModeration(denunciante, admin, comentario);

        var notifications = notificationRepository.findAll().stream()
                .filter(n -> n.getType() == NotificationType.MODERATION)
                .toList();
        assertThat(notifications).hasSize(1);
        Notification notification = notifications.get(0);
        assertThat(notification.getRecipient().getUsername()).isEqualTo("c1223comenta");
        assertThat(notification.getGroupKey()).endsWith(":REMOVED");
    }

    private LoginResult admin(String username, String email) throws Exception {
        registerUser(username, email);
        confirmAccount(username);
        User user = userRepository.findByUsernameIgnoreCase(username);
        user.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(user);
        entityManager.flush();
        entityManager.clear();
        return login(username);
    }

    private void removeByModeration(LoginResult reporter, LoginResult admin, String commentPublicId) throws Exception {
        mockMvc.perform(post("/reports")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"COMMENT\",\"targetPublicId\":\"" + commentPublicId
                                + "\",\"reason\":\"SPAM\"}"))
                .andExpect(status().isNoContent());
        MvcResult queue = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode items = json.readTree(queue.getResponse().getContentAsString()).get("items");
        assertThat(items.size()).isEqualTo(1);
        String casePublicId = items.get(0).get("publicId").asText();
        mockMvc.perform(post("/moderation/cases/" + casePublicId + "/remove").cookie(admin.cookie()))
                .andExpect(status().isNoContent());
        entityManager.flush();
        entityManager.clear();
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

    private String comment(LoginResult author, String postId, String content, String parentPublicId) throws Exception {
        String body = parentPublicId == null
                ? "{\"content\":\"" + content + "\"}"
                : "{\"content\":\"" + content + "\",\"parentPublicId\":\"" + parentPublicId + "\"}";
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    private Counters counters(String postPublicId) {
        Object[] row = (Object[]) entityManager
                .createNativeQuery("select reaction_count, comment_count, view_count,"
                        + " favorite_count, engagement_score from _post where public_id = :publicId")
                .setParameter("publicId", UUID.fromString(postPublicId))
                .getSingleResult();
        return new Counters(
                ((Number) row[0]).intValue(),
                ((Number) row[1]).intValue(),
                ((Number) row[2]).intValue(),
                ((Number) row[3]).intValue(),
                ((Number) row[4]).intValue());
    }

    private boolean commentedFlag(String username, String postPublicId) {
        Object value = entityManager
                .createNativeQuery("select pv.commented from post_view pv"
                        + " join _user u on u.id = pv.user_id"
                        + " join _post p on p.id = pv.post_id"
                        + " where u.username = :username and p.public_id = :publicId")
                .setParameter("username", username)
                .setParameter("publicId", UUID.fromString(postPublicId))
                .getSingleResult();
        return value instanceof Boolean flag ? flag : ((Number) value).intValue() != 0;
    }

    private Object commentDeletedAt(String commentPublicId) {
        return entityManager
                .createNativeQuery("select deleted_at from post_comments where public_id = :publicId")
                .setParameter("publicId", UUID.fromString(commentPublicId))
                .getSingleResult();
    }
}
