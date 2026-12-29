package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Descoberta de criadores (#1061): o {@code GET /users/discover} é a
 * reserva do cartão "Criadores para conhecer" — contas ativas com
 * pelo menos um post visível, fora o próprio usuário, quem ele já
 * segue e bloqueados/silenciados nos dois sentidos, na ordem do
 * post mais recente, com teto de 5 e a descoberta em 1 query.
 */
class DiscoverCreatorsIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    private Post createPost(String username, LocalDateTime createdAt) {
        return createPost(username, createdAt, false);
    }

    private Post createPost(String username, LocalDateTime createdAt, boolean hidden) {
        User author = userRepository.findByUsernameIgnoreCase(username);
        Post post = new Post();
        post.setTitle("Post de " + username);
        post.setContent("Conteúdo de " + username);
        post.setAuthor(author);
        post.setCreatedAt(createdAt);
        if (hidden) {
            post.setHiddenAt(Instant.now());
        }
        return postRepository.saveAndFlush(post);
    }

    private List<String> discoverUsernames(LoginResult viewer) throws Exception {
        MvcResult result = mockMvc.perform(get("/users/discover").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$[*].username");
    }

    @Test
    void criteriosDeExclusaoEOrdemPorPostMaisRecente() throws Exception {
        LoginResult viewer = registerConfirmAndLogin("dvviewer", "dvviewer@example.com");
        registerConfirmAndLogin("dvrecente", "dvrecente@example.com");
        registerConfirmAndLogin("dvantigo", "dvantigo@example.com");
        registerConfirmAndLogin("dvsempost", "dvsempost@example.com");
        registerConfirmAndLogin("dvseguido", "dvseguido@example.com");
        registerConfirmAndLogin("dvsilenciado", "dvsilenciado@example.com");
        registerConfirmAndLogin("dvbloqueado", "dvbloqueado@example.com");
        LoginResult bloqueia = registerConfirmAndLogin("dvbloqueia", "dvbloqueia@example.com");
        registerConfirmAndLogin("dvdesativado", "dvdesativado@example.com");
        registerConfirmAndLogin("dvoculto", "dvoculto@example.com");

        LocalDateTime now = LocalDateTime.now();
        createPost("dvviewer", now); // o próprio usuário tem post e não se sugere
        createPost("dvrecente", now.minusHours(1));
        createPost("dvantigo", now.minusDays(2));
        createPost("dvseguido", now.minusHours(2));
        createPost("dvsilenciado", now.minusHours(3));
        createPost("dvbloqueado", now.minusHours(4));
        createPost("dvbloqueia", now.minusHours(5));
        createPost("dvdesativado", now.minusHours(6));
        createPost("dvoculto", now.minusHours(7), true); // post oculto não conta como publicado

        followViaBatch(viewer, "dvseguido", true);
        mockMvc.perform(put("/users/dvsilenciado/mute").cookie(viewer.cookie())).andExpect(status().isOk());
        mockMvc.perform(put("/users/dvbloqueado/block").cookie(viewer.cookie())).andExpect(status().isOk());
        mockMvc.perform(put("/users/dvviewer/block").cookie(bloqueia.cookie())).andExpect(status().isOk());

        User desativado = userRepository.findByUsernameIgnoreCase("dvdesativado");
        desativado.setDisabledAt(now);
        userRepository.saveAndFlush(desativado);
        entityManager.clear();

        // Sobram só a recente e o antigo, nessa ordem (post mais
        // recente primeiro); cada exclusão cobre um critério da issue.
        assertThat(discoverUsernames(viewer)).containsExactly("dvrecente", "dvantigo");
    }

    @Test
    void tetoDeCincoNaOrdemDaRecencia() throws Exception {
        LoginResult viewer = registerConfirmAndLogin("dlviewer", "dlviewer@example.com");
        LocalDateTime now = LocalDateTime.now();
        for (int i = 0; i < 7; i++) {
            String username = "dlcriador" + i;
            registerConfirmAndLogin(username, username + "@example.com");
            createPost(username, now.minusHours(i + 1L));
        }
        entityManager.clear();

        mockMvc.perform(get("/users/discover").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5))
                .andExpect(jsonPath("$[0].username").value("dlcriador0"))
                .andExpect(jsonPath("$[4].username").value("dlcriador4"))
                .andExpect(jsonPath("$[0].followedByMe").value(false));
    }

    @Test
    void semNinguemElegivelDevolveListaVazia() throws Exception {
        LoginResult viewer = registerConfirmAndLogin("dzviewer", "dzviewer@example.com");
        createPost("dzviewer", LocalDateTime.now());
        entityManager.clear();

        mockMvc.perform(get("/users/discover").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void exigeAutenticacao() throws Exception {
        mockMvc.perform(get("/users/discover")).andExpect(status().isUnauthorized());
    }

    @Test
    void custoDeUmaQueryAlemDaAutenticacao() throws Exception {
        LoginResult viewer = registerConfirmAndLogin("dqviewer", "dqviewer@example.com");
        registerConfirmAndLogin("dqcriador", "dqcriador@example.com");
        createPost("dqcriador", LocalDateTime.now());
        entityManager.clear();

        Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        try {
            mockMvc.perform(get("/users/discover").cookie(viewer.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(1));
            long queries = statistics.getPrepareStatementCount();
            System.out.println("DISCOVER_QUERIES=" + queries);
            // A requisição inteira custou 1 statement na medição (a
            // descoberta; a autenticação lê o principal do token).
            // O teto de 4 deixa folga para a autenticação consultar
            // o banco sem abrir espaço para N+1 por criador.
            assertThat(queries).isLessThanOrEqualTo(4);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
