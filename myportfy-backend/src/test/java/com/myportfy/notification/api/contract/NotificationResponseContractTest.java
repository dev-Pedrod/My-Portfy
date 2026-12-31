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
            TestTransaction.start();
        }
    }

    @Test
    void contadorDeNaoLidas() throws Exception {
        // Usuario proprio: o teste da pagina commita a transacao e o
        // autor dela fica no banco para os demais testes da classe.
        LoginResult autor = registerConfirmAndLogin("c927nconta", "c927nconta@example.com");

        MvcResult result = mockMvc.perform(get("/notifications/unread-count").cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("unread-count", result);
    }
}
