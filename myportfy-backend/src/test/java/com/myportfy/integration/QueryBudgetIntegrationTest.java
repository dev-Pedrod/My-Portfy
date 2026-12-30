package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.CommentReaction;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.engagement.domain.ReactionEmoji;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.TemplateRepository;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Orcamento de statements por endpoint quente (Hibernate Statistics,
 * contando tambem a autenticacao). Regressao de N+1/count/offset
 * quebra o build aqui, nao a producao. Os tetos sao as metas da
 * skill high-performance-persistence; o feed logado mede 2 desde a
 * #559 (projecao com LEFT JOIN + galerias da pagina em lote) e 3
 * desde a #644, excecao registrada so para o feed: a previa do
 * comentario relevante vai embutida na resposta (projecao +
 * galerias + lote de comentarios), aposentando a segunda chamada
 * HTTP que o front fazia — o total de idas ao banco nao mudou.
 */
class QueryBudgetIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private PostCommentRepository commentRepository;

    @Autowired
    private PostReactionRepository reactionRepository;

    @Autowired
    private CommentReactionRepository commentReactionRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private TemplateRepository templateRepository;

    private LoginResult viewer;
    private User viewerUser;
    private Post mainPost;
    private PostComment firstRoot;

    @BeforeEach
    void setUp() throws Exception {
        viewer = registerConfirmAndLogin("budgetviewer", "budgetviewer@example.com");
        viewerUser = userRepository.findByUsernameIgnoreCase("budgetviewer");

        Category category = categoryRepository.saveAndFlush(new Category("BudgetCat"));
        List<User> authors = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            User author = new User();
            author.setUsername("budgetauthor" + i);
            author.setEmail("budgetauthor" + i + "@example.com");
            author.setFullName("Budget Author " + i);
            author.setPassword("encoded-password");
            author.setGender(Gender.FEMALE);
            author.setIsEmailEnabled(true);
            author.setCreatedAt(LocalDateTime.now());
            authors.add(author);
        }
        userRepository.saveAllAndFlush(authors);

        List<Post> posts = new ArrayList<>();
        for (int i = 0; i < authors.size(); i++) {
            Post post = new Post();
            post.setTitle("Budget post " + i);
            post.setContent("Conteudo budget " + i);
            post.setAuthor(authors.get(i));
            post.setCreatedAt(LocalDateTime.now().plusMinutes(i));
            post.getCategories().add(category);
            posts.add(post);
        }
        postRepository.saveAllAndFlush(posts);
        mainPost = posts.get(posts.size() - 1);

        // Reacoes de varios usuarios + a minha, no post principal.
        List<PostReaction> reactions = new ArrayList<>();
        for (User author : authors) {
            reactions.add(new PostReaction(mainPost, author, new ReactionEmoji("\u2764\uFE0F")));
        }
        reactions.add(new PostReaction(mainPost, viewerUser, new ReactionEmoji("\uD83D\uDC4F")));
        reactionRepository.saveAllAndFlush(reactions);

        // Raizes com respostas e minha reacao em comentario.
        for (int i = 0; i < 5; i++) {
            PostComment root = comment(
                    mainPost, authors.get(i), null, "Raiz " + i, Instant.now().plusSeconds(i * 60L));
            commentRepository.saveAndFlush(root);
            root.setRootId(root.getId());
            commentRepository.saveAndFlush(root);
            if (i == 0) {
                firstRoot = root;
            }
            for (int j = 0; j < 3; j++) {
                PostComment reply = comment(
                        mainPost,
                        authors.get(j),
                        root,
                        "Resposta " + i + "-" + j,
                        Instant.now().plusSeconds(i * 60L + j + 1));
                reply.setRootId(root.getId());
                commentRepository.saveAndFlush(reply);
            }
            commentReactionRepository.saveAndFlush(
                    new CommentReaction(root, viewerUser, new ReactionEmoji("\uD83D\uDCA1")));
        }

        // Notificacoes nao lidas para o viewer.
        for (int i = 0; i < 5; i++) {
            Notification notification = new Notification();
            notification.setRecipient(viewerUser);
            notification.setActor(authors.get(i));
            notification.setType(NotificationType.POST_REACTION);
            notification.setPost(mainPost);
            notification.setGroupKey("POST_REACTION:" + mainPost.getId() + ":" + i);
            notification.setCreatedAt(Instant.now().plusSeconds(i));
            notificationRepository.saveAndFlush(notification);
        }

        // Portfolio do autor principal, com secao de posts destacados.
        Template template = new Template();
        template.setOwner(authors.get(authors.size() - 1));
        template.setDisplayName("Budget Author Dev");
        template.setHeadline("Headline budget");
        PortfolioSection projects = new PortfolioSection(SectionType.PROJECTS, "Projetos", null, true, 0);
        projects.setTemplate(template);
        projects.getItems()
                .add(new PortfolioItem("Projeto budget", null, "Descricao", null, null, 0, null, null, "CARD"));
        PortfolioSection featured = new PortfolioSection(SectionType.POSTS, "Publicacoes", null, true, 1);
        featured.setTemplate(template);
        featured.getItems().add(new PortfolioItem(null, null, null, null, null, 0, mainPost.getId(), null, null));
        template.getSections().addAll(List.of(projects, featured));
        templateRepository.saveAndFlush(template);

        // Portfolio do viewer (editor): cria o padrao fora da medicao.
        mockMvc.perform(get("/templates/me").cookie(viewer.cookie())).andExpect(status().isOk());
        entityManager.flush();
        entityManager.clear();
    }

    private PostComment comment(Post post, User author, PostComment parent, String content, Instant createdAt) {
        PostComment comment = new PostComment();
        comment.setPost(post);
        comment.setAuthor(author);
        comment.setParent(parent);
        comment.setDepth(parent == null ? 0 : 1);
        comment.setContent(content);
        comment.setCreatedAt(createdAt);
        return comment;
    }

    /** Executa a requisicao contando statements preparados pelo Hibernate. */
    private long statements(MockHttpServletRequestBuilder request) throws Exception {
        Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        try {
            mockMvc.perform(request).andExpect(status().isOk());
            return statistics.getPrepareStatementCount();
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    private void budget(String endpoint, long max, MockHttpServletRequestBuilder request) throws Exception {
        // Statistics e global da SessionFactory: tarefa assincrona de
        // outro teste (listener de e-mail, limpeza agendada) pode
        // preparar um statement durante a medicao e inflar a conta.
        // N+1 de verdade estoura em toda tentativa; ruido, nao. Vale
        // a menor de 3 medicoes.
        long measured = Long.MAX_VALUE;
        for (int attempt = 0; attempt < 3 && measured > max; attempt++) {
            measured = Math.min(measured, statements(request));
        }
        System.out.println("QUERY_BUDGET " + endpoint + "=" + measured + " (max " + max + ")");
        assertThat(measured).as("%s estourou o orcamento de queries", endpoint).isLessThanOrEqualTo(max);
    }

    @Test
    void feedLogadoTresQueries() throws Exception {
        // #559: projecao (1) + galerias da pagina em lote (1).
        // #644: + lote do comentario relevante embutido (1) — excecao
        // registrada so para o feed; antes eram 2 queries + uma
        // segunda chamada HTTP do front para o mesmo lote.
        budget("feed-logado", 3, get("/posts").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void feedRelevanteTresQueries() throws Exception {
        // #621: o fator pessoal entra na mesma query do score
        // (LEFT JOIN post_view); #644 soma o lote da previa.
        budget(
                "feed-relevante",
                3,
                get("/posts").param("sort", "relevant").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void feedSeguindoDuasQueries() throws Exception {
        budget(
                "feed-seguindo",
                2,
                get("/posts").param("scope", "following").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void listaSeguidoresUmaQuery() throws Exception {
        budget(
                "seguidores",
                1,
                get("/users/budgetauthor9/followers").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void listaSeguindoUmaQuery() throws Exception {
        budget(
                "seguindo",
                1,
                get("/users/budgetviewer/following").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void listaSilenciadosUmaQuery() throws Exception {
        budget("silenciados", 1, get("/users/me/muted").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void listaBloqueadosUmaQuery() throws Exception {
        budget("bloqueados", 1, get("/users/me/blocked").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void comentariosUmaQuery() throws Exception {
        // #606: sem respostas aninhadas, a página de raízes é a
        // projeção sozinha — o fio vem pelo endpoint de respostas.
        budget(
                "comentarios",
                1,
                get("/posts/" + mainPost.getPublicId() + "/comments")
                        .param("limit", "20")
                        .cookie(viewer.cookie()));
    }

    @Test
    void respostasUmaQuery() throws Exception {
        budget(
                "respostas",
                1,
                get("/posts/" + mainPost.getPublicId() + "/comments/" + firstRoot.getPublicId() + "/replies")
                        .param("limit", "20")
                        .cookie(viewer.cookie()));
    }

    @Test
    void quemReagiuUmaQuery() throws Exception {
        budget(
                "quem-reagiu",
                1,
                get("/posts/" + mainPost.getPublicId() + "/reactions")
                        .param("limit", "20")
                        .cookie(viewer.cookie()));
    }

    @Test
    void notificacoesListaUmaQuery() throws Exception {
        budget("notificacoes", 1, get("/notifications").param("limit", "20").cookie(viewer.cookie()));
    }

    @Test
    void unreadCountNoMaximoUmaQuery() throws Exception {
        budget("unread-count", 1, get("/notifications/unread-count").cookie(viewer.cookie()));
    }

    @Test
    void buscaGlobalNoMaximoCincoQueries() throws Exception {
        // #1141: usuários (1) + postagens (ids 1 + projeção do feed 1
        // + galerias em lote 1) + portfólios (1). A postagem da busca
        // é o post do feed, com a galeria em lote como no feed e no
        // perfil (#559) — sem N+1: continua 1 lote por página.
        budget("busca", 5, get("/search").param("q", "budget").cookie(viewer.cookie()));
    }

    @Test
    void buscaGlobalComFiltrosNoMaximoCincoQueries() throws Exception {
        // #1144: filtros e ordenação por data entram DENTRO das
        // consultas de cada seção (fragmentos de WHERE/ORDER BY
        // sobre os joins que já existiam) — nenhum statement a
        // mais, nenhum N+1: o teto segue 5 com tudo ligado.
        long categoryId = categoryRepository.findAll().stream()
                .filter(c -> c.getName().equals("BudgetCat"))
                .findFirst()
                .orElseThrow()
                .getId();
        budget(
                "busca-filtrada",
                5,
                get("/search")
                        .param("q", "budget")
                        .param("sort", "newest")
                        .param("categoryId", String.valueOf(categoryId))
                        .param("hasPhoto", "true")
                        .param("onlyWithPortfolio", "true")
                        .param("onlyNotFollowing", "true")
                        .cookie(viewer.cookie()));
    }

    @Test
    void portfolioPublicoDuasQueries() throws Exception {
        budget("portfolio-publico", 2, get("/templates/by-username/budgetauthor9"));
    }

    @Test
    void portfolioPublicoPreservaKindDoBloco() throws Exception {
        // A projecao de 2 queries nao pode perder o kind da
        // biblioteca etapa 2 (blocos internos da secao).
        mockMvc.perform(get("/templates/by-username/budgetauthor9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items[0].kind").value("CARD"));
    }

    @Test
    void perfilPublicoTresQueries() throws Exception {
        // #559: cabecalho (1) + projecao da publicacao recente (1) +
        // galeria dela em lote (1). Sem N+1: continua 1 lote por pagina.
        budget("perfil-publico", 3, get("/users/budgetauthor9/profile").cookie(viewer.cookie()));
    }

    @Test
    void postsDoPerfilDuasQueries() throws Exception {
        // #559: projecao (1) + galerias da pagina em lote (1).
        budget(
                "perfil-posts",
                2,
                get("/users/budgetauthor9/posts").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void interacoesDoPerfilUmaQuery() throws Exception {
        budget(
                "perfil-interacoes",
                1,
                get("/users/budgetauthor9/activity").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void salvosDuasQueries() throws Exception {
        // #559: projecao (1) + galerias da pagina em lote (1).
        budget("salvos", 2, get("/posts/favorites").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void feedRelevanciaTresQueries() throws Exception {
        budget(
                "feed-relevancia",
                3,
                get("/posts").param("sort", "relevant").param("size", "20").cookie(viewer.cookie()));
    }

    @Test
    void editorDuasQueries() throws Exception {
        budget("editor", 2, get("/templates/me").cookie(viewer.cookie()));
    }
}
