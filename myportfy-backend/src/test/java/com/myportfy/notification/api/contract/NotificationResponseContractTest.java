package com.myportfy.notification.api.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das notificações (#927): a página com o ator
 * enxuto aninhado e o contador de não lidas. A notificação nasce em
 * listener AFTER_COMMIT, então o teste commita a transação para ela
 * existir de verdade (mesmo padrão da suíte de minimização). Ver
 * {@link ResponseContract}.
 */
class NotificationResponseContractTest extends IntegrationTestSupport {

    private void darFoto(String username) {
        User user = userRepository.findByUsernameIgnoreCase(username);
        user.setProfilePictureURL("https://img.example/" + username + ".png");
        // Escolha de avatar preenchida (#1166): campo condicional
        // (NON_NULL) das respostas de autor, a fixture o preenche
        // como preenche a foto, para o contrato enxergar a chave.
        user.setAvatarChoice("{\"kind\":\"PERSONA\",\"id\":\"f3\"}");
        userRepository.saveAndFlush(user);
        entityManager.clear();
    }

    @Test
    void paginaDeNotificacoes() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927nautor", "c927nautor@example.com");
        LoginResult comentarista = registerConfirmAndLogin("c927ncomen", "c927ncomen@example.com");
        darFoto("c927ncomen");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do contrato\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(comentarista.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario que notifica\"}"))
                .andExpect(status().isCreated());

        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            MvcResult result = mockMvc.perform(get("/notifications").cookie(autor.cookie()))
                    .andExpect(status().isOk())
                    .andReturn();

            ResponseContract.assertShape("notifications-page", result);
        } finally {
            // Limpa a cena commitada (#1190): sem a limpeza, o post
            // com texto fica no banco compartilhado da suíte e aparece
            // na primeira página do feed dos testes seguintes, o que
            // quebrava ContentResponseContractTest.feedComPostSoComFoto
            // de forma intermitente no CI.
            TestTransaction.start();
            String cena = "(select id from _user where username in ('c927nautor','c927ncomen'))";
            entityManager
                    .createNativeQuery("delete from notifications where post_id in "
                            + "(select id from _post where user_id in " + cena + ")")
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from post_comments where post_id in "
                            + "(select id from _post where user_id in " + cena + ")")
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _post_categories where posts_id in "
                            + "(select id from _post where user_id in " + cena + ")")
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _post where user_id in " + cena)
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from refresh_token where user_id in " + cena)
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _confirmation_token where _user_id in " + cena)
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user_roles where _user_id in " + cena)
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user where username in ('c927nautor','c927ncomen')")
                    .executeUpdate();
            entityManager.flush();
            entityManager.clear();
            TestTransaction.flagForCommit();
            TestTransaction.end();
        }
    }

    @Test
    void contadorDeNaoLidas() throws Exception {
        // Usuario proprio: o teste da pagina commita a transacao e
        // limpa a cena no finally (#1190); este usa o seu para nao
        // depender daquela cena.
        LoginResult autor = registerConfirmAndLogin("c927nconta", "c927nconta@example.com");

        MvcResult result = mockMvc.perform(get("/notifications/unread-count").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("unread-count", result);
    }
}
