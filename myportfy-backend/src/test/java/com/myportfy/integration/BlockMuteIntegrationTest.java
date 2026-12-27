package com.myportfy.integration;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

/**
 * Bloquear/silenciar (#264): silêncio unilateral e invisível com
 * expiração na query; bloqueio bilateral removendo follows, cortando
 * interação pela API e mantendo o portfólio público visível.
 */
class BlockMuteIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostCommentRepository commentRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    private LoginResult ana;
    private LoginResult bruno;
    private LoginResult carla;
    private Post brunoPost;
    private Post anaPost;

    @BeforeEach
    void setUp() throws Exception {
        ana = registerConfirmAndLogin("muteana", "muteana@example.com");
        bruno = registerConfirmAndLogin("mutebruno", "mutebruno@example.com");
        carla = registerConfirmAndLogin("mutecarla", "mutecarla@example.com");
        anaPost = createPost("muteana", "Post da Ana mute");
        brunoPost = createPost("mutebruno", "Post do Bruno mute");
        createPost("mutecarla", "Post da Carla mute");
        comment(brunoPost, "mutebruno", "Comentário do Bruno");
        comment(anaPost, "mutebruno", "Bruno na thread da Ana");
    }

    private Post createPost(String username, String title) {
        User author = userRepository.findByUsernameIgnoreCase(username);
        Post post = new Post();
        post.setTitle(title);
        post.setContent("Conteúdo de " + title);
        post.setAuthor(author);
        post.setCreatedAt(LocalDateTime.now());
        return postRepository.saveAndFlush(post);
    }

    private PostComment comment(Post post, String username, String content) {
        PostComment comment = new PostComment();
        comment.setPost(post);
        comment.setAuthor(userRepository.findByUsernameIgnoreCase(username));
        comment.setDepth(0);
        comment.setContent(content);
        comment.setPath("pending");
        comment.setCreatedAt(Instant.now());
        commentRepository.saveAndFlush(comment);
        comment.setPath(String.format("%012d", comment.getId()));
        return commentRepository.saveAndFlush(comment);
    }

    private void notification(String recipient, String actor) {
        Notification notification = new Notification();
        notification.setRecipient(userRepository.findByUsernameIgnoreCase(recipient));
        notification.setActor(userRepository.findByUsernameIgnoreCase(actor));
        notification.setType(NotificationType.POST_REACTION);
        notification.setPost(anaPost);
        notification.setGroupKey("POST_REACTION:" + anaPost.getPublicId() + ":" + actor);
        notification.setCreatedAt(Instant.now());
        notificationRepository.saveAndFlush(notification);
    }

    @Test
    void silenciarEscondeFeedBuscaThreadENotificacaoSemAvisar() throws Exception {
        // Ana segue Bruno: silenciar não desfaz o follow.
        followViaBatch(ana, "mutebruno", true);
        notification("muteana", "mutebruno");

        mockMvc.perform(put("/users/mutebruno/mute")
                        .cookie(ana.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"duration\":\"SEVEN_DAYS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mutedByMe").value(true))
                // #926: a resposta da ação é só o estado — sem o
                // username ecoado e sem a expiração (ela é da lista).
                .andExpect(jsonPath("$.username").doesNotExist())
                .andExpect(jsonPath("$.muteExpiresAt").doesNotExist());
        // A expiração vive na lista de silenciados das configurações.
        mockMvc.perform(get("/users/me/muted").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].muteExpiresAt").isNotEmpty());
        // Idempotente e renova a duração.
        mockMvc.perform(put("/users/mutebruno/mute")
                        .cookie(ana.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"duration\":\"PERMANENT\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mutedByMe").value(true));
        mockMvc.perform(get("/users/me/muted").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].muteExpiresAt").value(org.hamcrest.Matchers.nullValue()));

        // Feed geral e Seguindo da Ana sem Bruno; Carla continua.
        mockMvc.perform(get("/posts").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Post do Bruno mute"))))
                .andExpect(content().string(containsString("Post da Carla mute")));
        mockMvc.perform(get("/posts").param("scope", "following").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Post do Bruno mute"))))
                .andExpect(content().string(containsString("Post da Ana mute")));
        // Quem não silenciou (Carla) e o próprio Bruno continuam
        // vendo (o silenciamento é invisível); anônimo nem lê (#598).
        mockMvc.perform(get("/posts").cookie(carla.cookie()))
                .andExpect(content().string(containsString("Post do Bruno mute")));
        mockMvc.perform(get("/posts").cookie(bruno.cookie()))
                .andExpect(content().string(containsString("Post da Ana mute")));

        // Busca da Ana sem usuário/post/portfólio do Bruno.
        mockMvc.perform(get("/search").param("q", "mutebruno").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content.length()").value(0));
        mockMvc.perform(get("/search")
                        .param("q", "Bruno mute")
                        .param("type", "posts")
                        .cookie(ana.cookie()))
                .andExpect(jsonPath("$.posts.content.length()").value(0));

        // Thread da Ana sem o comentário do Bruno; detalhe direto do
        // post dele continua acessível. O estado de quem olha NÃO vai
        // no autor do post (#925): vive na resposta do perfil, como
        // conferido logo abaixo.
        mockMvc.perform(get("/posts/" + anaPost.getPublicId() + "/comments").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Bruno na thread da Ana"))));
        mockMvc.perform(get("/posts/" + brunoPost.getPublicId()).cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.author.mutedByMe").doesNotExist())
                .andExpect(jsonPath("$.author.followedByMe").doesNotExist());

        // Notificação existente some da lista e do contador.
        mockMvc.perform(get("/notifications").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/notifications/unread-count").cookie(ana.cookie()))
                .andExpect(jsonPath("$.unread").value(0));

        // Portfólio direto continua visível; o estado de quem olha
        // vive na resposta do perfil, não no payload do portfólio.
        mockMvc.perform(get("/templates/by-username/mutebruno").cookie(ana.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/mutebruno/profile").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mutedByMe").value(true))
                .andExpect(jsonPath("$.followerCount").value(1));
        mockMvc.perform(get("/templates/by-username/muteana").cookie(bruno.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/muteana/profile").cookie(bruno.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mutedByMe").value(false));

        // Lista das configurações + dessilenciar idempotente.
        mockMvc.perform(get("/users/me/muted").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].username").value("mutebruno"));
        mockMvc.perform(delete("/users/mutebruno/mute").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mutedByMe").value(false));
        mockMvc.perform(delete("/users/mutebruno/mute").cookie(ana.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/posts").cookie(ana.cookie()))
                .andExpect(content().string(containsString("Post do Bruno mute")));
        mockMvc.perform(get("/notifications/unread-count").cookie(ana.cookie()))
                .andExpect(jsonPath("$.unread").value(1));
    }

    @Test
    void silencioExpiradoVoltaSozinho() throws Exception {
        mockMvc.perform(put("/users/mutebruno/mute")
                        .cookie(ana.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"duration\":\"SEVEN_DAYS\"}"))
                .andExpect(status().isOk());
        // Expira no banco: a query resolve, sem job de limpeza.
        entityManager
                .createNativeQuery("update user_mute set expires_at = timestamp '2020-01-01 00:00:00'")
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(get("/posts").cookie(ana.cookie()))
                .andExpect(content().string(containsString("Post do Bruno mute")));
        mockMvc.perform(get("/users/me/muted").cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void bloquearRemoveFollowsCortaInteracaoEMantemPortfolio() throws Exception {
        followViaBatch(ana, "mutebruno", true);
        followViaBatch(bruno, "muteana", true);
        notification("muteana", "mutebruno");

        mockMvc.perform(put("/users/mutebruno/block").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blockedByMe").value(true));
        mockMvc.perform(put("/users/mutebruno/block").cookie(ana.cookie())).andExpect(status().isOk());

        // Follows dos dois lados removidos; contadores acompanham.
        mockMvc.perform(get("/templates/by-username/mutebruno").cookie(ana.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/mutebruno/profile").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blockedByMe").value(true))
                .andExpect(jsonPath("$.followedByMe").value(false))
                .andExpect(jsonPath("$.followerCount").value(0))
                .andExpect(jsonPath("$.followingCount").value(0));
        // Portfólio continua visível para o bloqueado logado, sem
        // revelar o estado inverso.
        mockMvc.perform(get("/templates/by-username/muteana").cookie(bruno.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/muteana/profile").cookie(bruno.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blockedByMe").value(false))
                .andExpect(jsonPath("$.followerCount").value(0));

        // Conteúdo some dos dois lados em feed/busca/thread/detalhe.
        mockMvc.perform(get("/posts").cookie(ana.cookie()))
                .andExpect(content().string(not(containsString("Post do Bruno mute"))));
        mockMvc.perform(get("/posts").cookie(bruno.cookie()))
                .andExpect(content().string(not(containsString("Post da Ana mute"))));
        mockMvc.perform(get("/posts/" + brunoPost.getPublicId()).cookie(ana.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/" + anaPost.getPublicId()).cookie(bruno.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/posts/" + anaPost.getPublicId() + "/comments").cookie(bruno.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/search").param("q", "mutebruno").cookie(ana.cookie()))
                .andExpect(jsonPath("$.users.content.length()").value(0));
        mockMvc.perform(get("/notifications").cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));

        // Interação rejeitada pela API nos dois sentidos.
        mockMvc.perform(post("/users/follows/batch")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"userId\":\"" + ana.userId()
                                + "\",\"following\":true,\"at\":"
                                + System.currentTimeMillis() + "}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        mockMvc.perform(post("/users/follows/batch")
                        .cookie(ana.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"userId\":\"" + bruno.userId()
                                + "\",\"following\":true,\"at\":"
                                + System.currentTimeMillis() + "}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        mockMvc.perform(post("/posts/" + anaPost.getPublicId() + "/comments")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"oi\"}"))
                .andExpect(status().isForbidden());
        reactToPostViaBatch(bruno, anaPost.getPublicId().toString(), "\u2764\uFE0F")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        reactToPostViaBatch(ana, brunoPost.getPublicId().toString(), "\u2764\uFE0F")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());

        // Contadores públicos não mudam por causa do bloqueio.
        mockMvc.perform(get("/posts/" + anaPost.getPublicId()).cookie(carla.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(0))
                .andExpect(jsonPath("$.commentCount").value(0));

        // Lista + desbloquear não restaura follow.
        mockMvc.perform(get("/users/me/blocked").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].username").value("mutebruno"));
        mockMvc.perform(delete("/users/mutebruno/block").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blockedByMe").value(false));
        mockMvc.perform(get("/users/mutebruno/profile").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.followerCount").value(0))
                .andExpect(jsonPath("$.followedByMe").value(false));
        mockMvc.perform(get("/posts").cookie(ana.cookie()))
                .andExpect(content().string(containsString("Post do Bruno mute")));
    }

    @Test
    void autoBloqueioSilencioEInexistenteSaoErroDeDominio() throws Exception {
        mockMvc.perform(put("/users/muteana/mute").cookie(ana.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("CANNOT_MUTE_SELF"));
        mockMvc.perform(put("/users/muteana/block").cookie(ana.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("CANNOT_BLOCK_SELF"));
        mockMvc.perform(put("/users/naoexiste/mute").cookie(ana.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(put("/users/naoexiste/block").cookie(ana.cookie())).andExpect(status().isNotFound());
        // Sem login não bloqueia/silencia nem lista.
        mockMvc.perform(put("/users/mutebruno/block")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/users/me/blocked")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/users/me/muted")).andExpect(status().isUnauthorized());
    }
}
