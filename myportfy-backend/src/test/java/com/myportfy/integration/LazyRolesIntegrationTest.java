package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.identity.application.UserService;
import com.myportfy.identity.domain.Role;
import com.myportfy.identity.domain.User;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.hibernate.Hibernate;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.TestPropertySource;

/**
 * Roles são LAZY: listagens com usuário (quem reagiu, notificações,
 * comentários) não podem buscar a coleção de roles de cada usuário da
 * página. A única coleção de roles inicializada numa requisição é a do
 * próprio usuário autenticado (filtro JWT / login), via fetch join.
 */
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class LazyRolesIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostReactionRepository reactionRepository;

    @Autowired
    private PostCommentRepository commentRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private UserService userService;

    @Autowired
    private BCryptPasswordEncoder passwordEncoder;

    private LoginResult author;
    private long postId;
    private long authorId;

    private User newUser(String username, Set<Role> roles) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(username + "@example.com");
        user.setFullName(username);
        user.setPassword(passwordEncoder.encode(PASSWORD));
        user.setIsEmailEnabled(true);
        user.setRoles(new java.util.HashSet<>(roles));
        return userRepository.saveAndFlush(user);
    }

    @BeforeEach
    void setUp() throws Exception {
        User authorUser = newUser("autor98", Set.of(Role.USER));
        authorId = authorUser.getId();
        List<User> others = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            others.add(newUser("reator98_" + i, Set.of(Role.USER)));
        }
        Post post = new Post();
        post.setTitle("Post");
        post.setContent("Conteudo");
        post.setAuthor(authorUser);
        post = postRepository.saveAndFlush(post);
        postId = post.getId();

        for (User other : others) {
            reactionRepository.save(new PostReaction(post, other, ReactionType.LIGHTNING));
            Notification notification = new Notification();
            notification.setRecipient(authorUser);
            notification.setActor(other);
            notification.setType(NotificationType.POST_REACTION);
            notification.setPost(post);
            notification.setCreatedAt(Instant.now());
            notificationRepository.save(notification);
        }
        for (int i = 0; i < 4; i++) {
            PostComment comment = new PostComment();
            comment.setPost(post);
            comment.setAuthor(others.get(i));
            comment.setPath("root" + i);
            comment.setDepth(0);
            comment.setContent("Comentario " + i);
            comment.setCreatedAt(Instant.now());
            commentRepository.save(comment);
        }
        entityManager.flush();
        author = login("autor98");
        entityManager.flush();
        entityManager.clear();
    }

    private Statistics statistics() {
        return entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
    }

    @Test
    void listagensNaoBuscamRolesDosUsuariosListados() throws Exception {
        org.assertj.core.api.SoftAssertions softly = new org.assertj.core.api.SoftAssertions();
        for (String[] listing : new String[][] {
            {"quem-reagiu", "/posts/" + postId + "/reactions"},
            {"notificacoes", "/notifications"},
            {"comentarios", "/posts/" + postId + "/comments"}
        }) {
            entityManager.clear();
            Statistics stats = statistics();
            stats.clear();
            mockMvc.perform(get(listing[1]).cookie(author.cookie())).andExpect(status().isOk());
            System.out.printf(
                    "[lazy-roles] %s statements=%d queries=%d collectionFetches=%d%n",
                    listing[0],
                    stats.getPrepareStatementCount(),
                    stats.getQueryExecutionCount(),
                    stats.getCollectionFetchCount());
            softly.assertThat(stats.getCollectionFetchCount())
                    .as("%s nao deve buscar roles dos usuarios listados", listing[0])
                    .isLessThanOrEqualTo(1);
        }
        softly.assertAll();
    }

    @Test
    void rolesNaoSaoInicializadasAoCarregarUsuarioComum() {
        entityManager.clear();
        User loaded = userRepository.findById(authorId).orElseThrow();
        assertThat(Hibernate.isInitialized(loaded.getRoles())).isFalse();
    }

    @Test
    void buscaDeAutenticacaoInicializaRolesNaMesmaQuery() {
        entityManager.clear();
        User loaded = userRepository.findWithRolesByUsernameIgnoreCase("AUTOR98");
        assertThat(loaded).isNotNull();
        // Inicializada pelo fetch join: o filtro JWT/login usa fora de transação.
        assertThat(Hibernate.isInitialized(loaded.getRoles())).isTrue();
        assertThat(loaded.getRoles()).containsExactly(Role.USER);
    }

    @Test
    void loginEAutorizacaoPorRoleContinuamFuncionando() throws Exception {
        newUser("admin98", Set.of(Role.USER, Role.ADMIN));
        entityManager.flush();
        entityManager.clear();

        // UserPrincipal nasce com as authorities (login e filtro JWT).
        UserDetails admin = userService.loadUserByUsername("admin98");
        assertThat(admin.getAuthorities()).extracting(Object::toString).contains("ROLE_USER", "ROLE_ADMIN");
        UserDetails byEmail = userService.loadUserByUsername("ADMIN98@EXAMPLE.COM");
        assertThat(byEmail.getUsername()).isEqualTo("admin98");

        // Usuário desativado continua fora da autenticação (disabledAt).
        User disabled = newUser("desativado98", Set.of(Role.USER));
        disabled.setDisabledAt(java.time.LocalDateTime.now());
        userRepository.saveAndFlush(disabled);
        entityManager.flush();
        entityManager.clear();
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> userService.loadUserByUsername("desativado98"))
                .isInstanceOf(org.springframework.security.core.userdetails.UsernameNotFoundException.class);

        // @PreAuthorize hasRole('ADMIN'): admin cria categoria...
        LoginResult adminLogin = login("admin98");
        mockMvc.perform(post("/categories")
                        .cookie(adminLogin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Categoria98\"}"))
                .andExpect(status().isCreated());
        // ...usuário comum não cria.
        mockMvc.perform(post("/categories")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Categoria98Comum\"}"))
                .andExpect(
                        result -> assertThat(result.getResponse().getStatus()).isNotEqualTo(201));
        // findByName sem resultado responde 404: a categoria nao foi criada.
        mockMvc.perform(get("/categories/by-name/Categoria98Comum").cookie(author.cookie()))
                .andExpect(status().isNotFound());
    }
}
