package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.TemplateRepository;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #1144: filtros e ordenação por data da busca global, provados de
 * ponta a ponta no endpoint — o filtro vale para o resultado
 * inteiro (não só para a página carregada) e a ordenação por data
 * substitui a relevância nas três seções. Sem campo novo em
 * resposta nenhuma: são só parâmetros de entrada.
 *
 * <p>Fixture com datas explícitas e crescentes (um &lt; dois &lt;
 * tres): um tem portfólio e o post mais antigo (com foto, na
 * categoria A); dois não tem portfólio; tres tem portfólio e o
 * post mais novo (sem foto, na categoria B).
 */
class SearchFiltersIntegrationTest extends IntegrationTestSupport {

    private static final LocalDateTime T1 = LocalDateTime.of(2026, 11, 1, 10, 0);
    private static final LocalDateTime T2 = LocalDateTime.of(2026, 11, 2, 10, 0);
    private static final LocalDateTime T3 = LocalDateTime.of(2026, 11, 3, 10, 0);

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TemplateRepository templateRepository;

    private LoginResult viewer;
    private Category categoryA;
    private Category categoryB;
    private Post postA;
    private Post postB;
    private Post postC;

    @BeforeEach
    void setUp() throws Exception {
        viewer = registerConfirmAndLogin("filtroviewer", "filtroviewer@example.com");

        User um = saveUser("ziltroum", "Ziltro Um", T1);
        User dois = saveUser("ziltrodois", "Ziltro Dois", T2);
        User tres = saveUser("ziltrotres", "Ziltro Tres", T3);
        saveTemplate(um, "Ziltro Um", T1);
        saveTemplate(tres, "Ziltro Tres", T3);

        categoryA = categoryRepository.saveAndFlush(new Category("ZiltroCatA"));
        categoryB = categoryRepository.saveAndFlush(new Category("ZiltroCatB"));

        postA = savePost(um, "Post ziltro A", T1, categoryA, "https://example.com/a.jpg");
        postB = savePost(tres, "Post ziltro B", T3, categoryB, null);
        postC = savePost(dois, "Post ziltro C", T2, categoryA, null);
    }

    private User saveUser(String username, String fullName, LocalDateTime createdAt) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(username + "@example.com");
        user.setFullName(fullName);
        user.setPassword("encoded-password");
        user.setGender(Gender.FEMALE);
        user.setIsEmailEnabled(true);
        user.setCreatedAt(createdAt);
        return userRepository.saveAndFlush(user);
    }

    private void saveTemplate(User owner, String displayName, LocalDateTime createdAt) {
        Template template = new Template();
        template.setOwner(owner);
        template.setDisplayName(displayName);
        template.setCreatedAt(createdAt);
        templateRepository.saveAndFlush(template);
    }

    private Post savePost(User author, String title, LocalDateTime createdAt, Category category, String imageUrl) {
        Post post = new Post();
        post.setTitle(title);
        post.setContent("Conteúdo ziltro de " + title);
        post.setAuthor(author);
        post.setCreatedAt(createdAt);
        post.setImageURL(imageUrl);
        post.getCategories().add(category);
        return postRepository.saveAndFlush(post);
    }

    private List<String> search(String section, String field, String... params) throws Exception {
        return searchWithQuery("ziltro", section, field, params);
    }

    private List<String> searchWithQuery(String q, String section, String field, String... params) throws Exception {
        var request = get("/search").param("q", q).cookie(viewer.cookie());
        for (int i = 0; i < params.length; i += 2) {
            request = request.param(params[i], params[i + 1]);
        }
        MvcResult result = mockMvc.perform(request).andExpect(status().isOk()).andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$." + section + ".content[*]." + field);
    }

    private List<String> postTitles(String... params) throws Exception {
        return search("posts", "title", params);
    }

    private List<String> usernames(String... params) throws Exception {
        return search("users", "username", params);
    }

    // ---------- postagens: categoria e foto ----------

    @Test
    void filtroPorCategoriaDevolveSoOsPostsDela() throws Exception {
        assertThat(postTitles("type", "posts", "categoryId", String.valueOf(categoryA.getId())))
                .containsExactly("Post ziltro C", "Post ziltro A");
        assertThat(postTitles("type", "posts", "categoryId", String.valueOf(categoryB.getId())))
                .containsExactly("Post ziltro B");
    }

    // #1196: a chegada do clique na hashtag é a busca sem termo
    // com a categoria aplicada — lista as postagens da categoria;
    // sem categoria, termo vazio continua sem resultado (#839).
    @Test
    void semTermoComCategoriaListaOsPostsDaCategoria() throws Exception {
        assertThat(searchWithQuery(
                        "", "posts", "title", "type", "posts", "categoryId", String.valueOf(categoryA.getId())))
                .containsExactly("Post ziltro C", "Post ziltro A");
        assertThat(searchWithQuery("", "posts", "title", "type", "posts")).isEmpty();
        // Usuários e portfólios não listam sem termo, mesmo com a
        // categoria na URL: a exceção é só das postagens.
        assertThat(searchWithQuery(
                        "", "users", "username", "type", "all", "categoryId", String.valueOf(categoryA.getId())))
                .isEmpty();
    }

    // #1229: sem termo, o filtro de foto sustenta a listagem de
    // postagens, como a categoria; e não sustenta as outras seções.
    @Test
    void semTermoComFotoListaSoOsPostsComFoto() throws Exception {
        assertThat(searchWithQuery("", "posts", "title", "type", "posts", "hasPhoto", "true"))
                .containsExactly("Post ziltro A");
        assertThat(searchWithQuery("", "users", "username", "type", "all", "hasPhoto", "true"))
                .isEmpty();
    }

    // #1229: sem termo, o filtro de portfólio sustenta a listagem
    // de usuários; postagens não listam com filtro de usuário.
    @Test
    void semTermoComPortfolioListaSoOsUsuariosComPortfolio() throws Exception {
        assertThat(searchWithQuery("", "users", "username", "type", "users", "onlyWithPortfolio", "true"))
                .containsExactly("ziltrotres", "ziltroum");
        assertThat(searchWithQuery("", "posts", "title", "type", "all", "onlyWithPortfolio", "true"))
                .isEmpty();
    }

    @Test
    void filtroSomenteComFotoDevolveSoQuemTemCapa() throws Exception {
        assertThat(postTitles("type", "posts", "hasPhoto", "true")).containsExactly("Post ziltro A");
        // Sem o filtro, os três aparecem: o padrão não mudou.
        assertThat(postTitles("type", "posts")).containsExactly("Post ziltro B", "Post ziltro C", "Post ziltro A");
    }

    @Test
    void filtrosDeCategoriaEFotoCombinam() throws Exception {
        assertThat(postTitles("type", "posts", "categoryId", String.valueOf(categoryA.getId()), "hasPhoto", "true"))
                .containsExactly("Post ziltro A");
        assertThat(postTitles("type", "posts", "categoryId", String.valueOf(categoryB.getId()), "hasPhoto", "true"))
                .isEmpty();
    }

    @Test
    void filtroValeParaOResultadoInteiroENaoSoParaAPagina() throws Exception {
        // Sete posts da categoria A intercalados por data com três
        // da B: sem filtro no banco, a primeira página de 5 traria
        // posts da B e a página seguinte perderia posts da A.
        User author = userRepository.findByUsernameIgnoreCase("ziltroum");
        for (int i = 1; i <= 7; i++) {
            savePost(author, "Pagina ziltro A" + i, T3.plusHours(i), categoryA, null);
            if (i <= 3) {
                savePost(author, "Pagina ziltro B" + i, T3.plusHours(i).plusMinutes(30), categoryB, null);
            }
        }

        MvcResult page0 = mockMvc.perform(get("/search")
                        .param("q", "ziltro")
                        .param("type", "posts")
                        .param("categoryId", String.valueOf(categoryA.getId()))
                        .param("sort", "newest")
                        .param("size", "5")
                        .param("page", "0")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        String body0 = page0.getResponse().getContentAsString();
        List<String> titles0 = JsonPath.read(body0, "$.posts.content[*].title");
        assertThat(titles0)
                .containsExactly(
                        "Pagina ziltro A7",
                        "Pagina ziltro A6",
                        "Pagina ziltro A5",
                        "Pagina ziltro A4",
                        "Pagina ziltro A3");
        assertThat((Boolean) JsonPath.read(body0, "$.posts.hasNext")).isTrue();

        MvcResult page1 = mockMvc.perform(get("/search")
                        .param("q", "ziltro")
                        .param("type", "posts")
                        .param("categoryId", String.valueOf(categoryA.getId()))
                        .param("sort", "newest")
                        .param("size", "5")
                        .param("page", "1")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        String body1 = page1.getResponse().getContentAsString();
        List<String> titles1 = JsonPath.read(body1, "$.posts.content[*].title");
        // Página 2: os 4 restantes da categoria A (7 novos + A e C da fixture).
        assertThat(titles1).containsExactly("Pagina ziltro A2", "Pagina ziltro A1", "Post ziltro C", "Post ziltro A");
        assertThat((Boolean) JsonPath.read(body1, "$.posts.hasNext")).isFalse();
    }

    // ---------- postagens: ordenação por data ----------

    @Test
    void ordenacaoPorDataDasPostagens() throws Exception {
        assertThat(postTitles("type", "posts", "sort", "newest"))
                .containsExactly("Post ziltro B", "Post ziltro C", "Post ziltro A");
        assertThat(postTitles("type", "posts", "sort", "oldest"))
                .containsExactly("Post ziltro A", "Post ziltro C", "Post ziltro B");
    }

    // ---------- usuários: portfólio e não seguidos ----------

    @Test
    void filtroSomenteComPortfolio() throws Exception {
        assertThat(usernames("type", "users", "onlyWithPortfolio", "true"))
                .containsExactlyInAnyOrder("ziltroum", "ziltrotres");
        assertThat(usernames("type", "users")).containsExactlyInAnyOrder("ziltroum", "ziltrodois", "ziltrotres");
    }

    @Test
    void filtroSomenteQuemNaoSigo() throws Exception {
        followViaBatch(viewer, "ziltroum", true);

        assertThat(usernames("type", "users", "onlyNotFollowing", "true"))
                .containsExactlyInAnyOrder("ziltrodois", "ziltrotres");
        // Combinado com portfólio: sobra só o tres.
        assertThat(usernames("type", "users", "onlyNotFollowing", "true", "onlyWithPortfolio", "true"))
                .containsExactly("ziltrotres");
    }

    @Test
    void ordenacaoPorDataDosUsuarios() throws Exception {
        assertThat(usernames("type", "users", "sort", "newest"))
                .containsExactly("ziltrotres", "ziltrodois", "ziltroum");
        assertThat(usernames("type", "users", "sort", "oldest"))
                .containsExactly("ziltroum", "ziltrodois", "ziltrotres");
    }

    // ---------- portfólios: ordenação por data ----------

    @Test
    void ordenacaoPorDataDosPortfolios() throws Exception {
        assertThat(search("portfolios", "username", "type", "portfolios", "sort", "newest"))
                .containsExactly("ziltrotres", "ziltroum");
        assertThat(search("portfolios", "username", "type", "portfolios", "sort", "oldest"))
                .containsExactly("ziltroum", "ziltrotres");
    }

    // ---------- padrões preservados ----------

    @Test
    void ordenacaoDesconhecidaCaiNaRelevancia() throws Exception {
        assertThat(postTitles("type", "posts", "sort", "banana"))
                .containsExactly("Post ziltro B", "Post ziltro C", "Post ziltro A");
    }
}
