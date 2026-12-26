package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Seguidores + feed Seguindo (#260): seguir/deixar de seguir
 * idempotente, contadores e listas, feed Seguindo com posts de quem
 * sigo e os meus, notificação FOLLOW agrupada sem renotificar em
 * refollow rápido.
 */
class FollowFeedIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    private LoginResult ana;
    private LoginResult bruno;
    private LoginResult carla;

    @BeforeEach
    void setUp() throws Exception {
        ana = registerConfirmAndLogin("followana", "followana@example.com");
        bruno = registerConfirmAndLogin("followbruno", "followbruno@example.com");
        carla = registerConfirmAndLogin("followcarla", "followcarla@example.com");
        post("followana", "Post da Ana");
        post("followbruno", "Post do Bruno");
        post("followcarla", "Post da Carla");
    }

    private void post(String username, String title) {
        User author = userRepository.findByUsernameIgnoreCase(username);
        Post post = new Post();
        post.setTitle(title);
        post.setContent("Conteúdo de " + title);
        post.setAuthor(author);
        post.setCreatedAt(LocalDateTime.now());
        postRepository.saveAndFlush(post);
    }

    @Test
    void seguirPersisteIdempotenteERefleteEmContadoresEListas() throws Exception {
        followBatchCall(ana, bruno.userId(), true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].following").value(true))
                .andExpect(jsonPath("$.results[0].followerCount").value(1));
        // Idempotente: repetir não duplica nem muda o contador.
        followBatchCall(ana, bruno.userId(), true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].followerCount").value(1));

        mockMvc.perform(get("/users/followbruno/followers").cookie(bruno.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].username").value("followana"))
                .andExpect(jsonPath("$.items[0].followedByMe").value(false));
        mockMvc.perform(get("/users/followana/following").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].username").value("followbruno"))
                .andExpect(jsonPath("$.items[0].followedByMe").value(true));

        // Contadores e estado de quem olha vivem na resposta do
        // perfil; o portfólio público segue acessível, sem eles.
        mockMvc.perform(get("/users/followbruno/profile").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.followerCount").value(1))
                .andExpect(jsonPath("$.followedByMe").value(true));
        mockMvc.perform(get("/templates/by-username/followbruno").cookie(ana.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/templates/by-username/followbruno")).andExpect(status().isOk());

        // Busca de usuários traz o estado na mesma resposta.
        mockMvc.perform(get("/search")
                        .param("q", "followbruno")
                        .param("type", "users")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content[0].followedByMe").value(true));

        // Deixar de seguir também é idempotente.
        followBatchCall(ana, bruno.userId(), false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].following").value(false))
                .andExpect(jsonPath("$.results[0].followerCount").value(0));
        followBatchCall(ana, bruno.userId(), false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].followerCount").value(0));
        mockMvc.perform(get("/users/followbruno/followers").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void feedSeguindoTemQuemSigoEOsMeusPosts() throws Exception {
        followViaBatch(ana, "followbruno", true);

        mockMvc.perform(get("/posts").param("scope", "following").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("private")))
                .andExpect(header().string("Cache-Control", containsString("no-cache")))
                .andExpect(content().string(containsString("Post do Bruno")))
                .andExpect(content().string(containsString("Post da Ana")))
                .andExpect(content().string(not(containsString("Post da Carla"))))
                .andExpect(jsonPath("$.content[?(@.author.username=='followbruno')]" + ".author.followedByMe")
                        .value(org.hamcrest.Matchers.hasItem(true)));

        // Geral com todo mundo para quem está logado (Carla lê).
        mockMvc.perform(get("/posts").cookie(carla.cookie()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Post da Carla")));

        // Anônimo no Seguindo: 401. Escopo inválido: 422.
        mockMvc.perform(get("/posts").param("scope", "following")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts").param("scope", "perto").cookie(ana.cookie()))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void autoSeguirEInexistenteSaoErroDeDominio() throws Exception {
        // No lote, erro de domínio do alvo é descarte do item,
        // sem derrubar a chamada.
        followBatchCall(ana, ana.userId(), true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").value("SELF_FOLLOW_NOT_ALLOWED"));
        followBatchCall(ana, java.util.UUID.randomUUID().toString(), true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").value("TARGET_NOT_FOUND"));
        mockMvc.perform(get("/users/naoexiste/followers").cookie(ana.cookie())).andExpect(status().isNotFound());
        // Sem login não segue.
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/users/follows/batch")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"items\":[]}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void semEmailConfirmadoNaoSegue() throws Exception {
        registerUser("follownovo", "follownovo@example.com");
        LoginResult novo = login("follownovo");
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/users/follows/batch")
                        .cookie(novo.cookie())
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"userId\":\"" + bruno.userId()
                                + "\",\"following\":true,\"at\":"
                                + System.currentTimeMillis() + "}]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void notificacaoFollowAgrupadaSemRenotificarEmRefollow() throws Exception {
        followViaBatch(ana, "followbruno", true);
        followViaBatch(carla, "followbruno", true);

        // Listener é AFTER_COMMIT: commita a tx do teste para ele
        // disparar de verdade e limpa tudo depois.
        org.springframework.test.context.transaction.TestTransaction.flagForCommit();
        org.springframework.test.context.transaction.TestTransaction.end();
        try {
            var notifications = notificationRepository.findAll().stream()
                    .filter(n -> n.getType() == NotificationType.FOLLOW)
                    .toList();
            assertThat(notifications).hasSize(1);
            assertThat(notifications.get(0).getActorCount()).isEqualTo(2);
            assertThat(notifications.get(0).getPost()).isNull();
            assertThat(notifications.get(0).getEmailDueAt()).isNotNull();

            // Lista de notificações não quebra sem post.
            mockMvc.perform(get("/notifications").cookie(bruno.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[0].type").value("FOLLOW"))
                    .andExpect(jsonPath("$.items[0].actorCount").value(2))
                    .andExpect(jsonPath("$.items[0].postPublicId").value(org.hamcrest.Matchers.nullValue()));

            // Unfollow não notifica; refollow dentro da janela também não.
            followViaBatch(ana, "followbruno", false);
            followViaBatch(ana, "followbruno", true);
            assertThat(notificationRepository.findAll().stream()
                            .filter(n -> n.getType() == NotificationType.FOLLOW)
                            .count())
                    .isEqualTo(1);
        } finally {
            org.springframework.test.context.transaction.TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from user_follow").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            entityManager.createNativeQuery("delete from _confirmation_token").executeUpdate();
            entityManager.createNativeQuery("delete from _user_roles").executeUpdate();
            entityManager
                    .createNativeQuery(
                            "delete from _user where username in" + " ('followana','followbruno','followcarla')")
                    .executeUpdate();
            // A limpeza tambem commita, senao o rollback do fim do
            // teste restaura os dados commitados acima.
            org.springframework.test.context.transaction.TestTransaction.flagForCommit();
            org.springframework.test.context.transaction.TestTransaction.end();
            org.springframework.test.context.transaction.TestTransaction.start();
        }
    }

    @Test
    void listasPaginamPorKeyset() throws Exception {
        followViaBatch(ana, "followbruno", true);
        followViaBatch(carla, "followbruno", true);

        String first = mockMvc.perform(
                        get("/users/followbruno/followers").param("size", "1").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String cursor = first.replaceAll(".*\"nextCursor\":\"([^\"]+)\".*", "$1");
        String firstUsername = first.replaceAll(".*\"username\":\"([^\"]+)\".*", "$1");
        mockMvc.perform(get("/users/followbruno/followers")
                        .param("size", "1")
                        .param("cursor", cursor)
                        .cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].username").value(org.hamcrest.Matchers.not(firstUsername)))
                .andExpect(jsonPath("$.nextCursor").value(org.hamcrest.Matchers.nullValue()));
    }
}
