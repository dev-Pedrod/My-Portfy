package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import java.time.Duration;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Ação de moderação sobre um post (ocultar, restaurar) invalida o
 * cache público do portfólio do autor, não só o do feed: sem isso o
 * post moderado seguia visível na seção POSTS do portfólio público
 * até o TTL expirar. O cache distribuído é um fake em memória (sem
 * Redis no perfil test), no mesmo padrão do teste de exclusão de
 * conta.
 */
class ModerationPortfolioCacheIntegrationTest extends IntegrationTestSupport {

    private static final String PORTFOLIO_KEY = "portfolio:public:autormodcache";

    @MockitoBean
    private DistributedCache cache;

    private final Map<String, Object> store = new ConcurrentHashMap<>();

    private LoginResult author;
    private LoginResult reporter;
    private LoginResult admin;

    @BeforeEach
    void fakeCacheEmMemoria() {
        store.clear();
        lenient()
                .doAnswer(invocation -> Optional.ofNullable(store.get(invocation.getArgument(0))))
                .when(cache)
                .get(anyString(), any(Class.class));
        lenient()
                .doAnswer(invocation -> {
                    store.put(invocation.getArgument(0), invocation.getArgument(1));
                    return null;
                })
                .when(cache)
                .put(anyString(), any(), any(Duration.class));
        lenient()
                .doAnswer(invocation -> {
                    for (Object key : invocation.getArguments()) {
                        store.remove(key);
                    }
                    return null;
                })
                .when(cache)
                .evict(anyString());
        lenient()
                .doAnswer(invocation -> {
                    for (Object key : invocation.getArguments()) {
                        store.remove(key);
                    }
                    return null;
                })
                .when(cache)
                .evict(anyString(), anyString());
        lenient()
                .doAnswer(invocation -> {
                    String prefix = invocation.getArgument(0);
                    store.keySet().removeIf(key -> key.startsWith(prefix));
                    return null;
                })
                .when(cache)
                .evictByPrefix(anyString());
        lenient()
                .doAnswer(invocation -> ((Supplier<?>) invocation.getArgument(3)).get())
                .when(cache)
                .getOrLoad(anyString(), any(Duration.class), any(Class.class), any());
    }

    @BeforeEach
    void usuarios() throws Exception {
        author = registerConfirmAndLogin("autormodcache", "autormodcache@example.com");
        reporter = registerConfirmAndLogin("reportermodcache", "reportermodcache@example.com");
        registerUser("adminmodcache", "adminmodcache@example.com");
        confirmAccount("adminmodcache");
        User adminUser = userRepository.findByUsernameIgnoreCase("adminmodcache");
        adminUser.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(adminUser);
        entityManager.clear();
        admin = login("adminmodcache");
    }

    private String createPost() throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String reportAndOpenCase(String postId) throws Exception {
        mockMvc.perform(post("/reports")
                        .cookie(reporter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"POST\",\"targetPublicId\":\"" + postId + "\""
                                + ",\"reason\":\"SPAM\",\"details\":\"detalhe\"}"))
                .andExpect(status().isNoContent());
        MvcResult cases = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        String json = cases.getResponse().getContentAsString();
        int start = json.indexOf("\"publicId\":\"") + 12;
        return json.substring(start, json.indexOf('"', start));
    }

    private void warmPortfolioCache() throws Exception {
        mockMvc.perform(get("/templates/by-username/autormodcache")).andExpect(status().isOk());
        assertThat(store).containsKey(PORTFOLIO_KEY);
    }

    // Regressão da #380 — coberto por este teste (auditoria #734).
    @Test
    void ocultarERestaurarPostInvalidaCachePublicoDoPortfolio() throws Exception {
        String postId = createPost();
        String casePublicId = reportAndOpenCase(postId);

        warmPortfolioCache();
        mockMvc.perform(post("/moderation/cases/" + casePublicId + "/hide").cookie(admin.cookie()))
                .andExpect(status().isNoContent());
        assertThat(store).doesNotContainKey(PORTFOLIO_KEY);

        warmPortfolioCache();
        mockMvc.perform(post("/moderation/cases/" + casePublicId + "/restore").cookie(admin.cookie()))
                .andExpect(status().isNoContent());
        assertThat(store).doesNotContainKey(PORTFOLIO_KEY);
    }
}
