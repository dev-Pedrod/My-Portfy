package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.platform.infrastructure.cache.DistributedCache;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * Excluir a conta revoga as sessoes na hora: o access JWT anterior
 * retorna 401, o refresh anterior nao funciona nem apos reativacao
 * e o portfolio publico nao continua servido do cache antigo.
 * O cache distribuido e um fake em memoria (sem Redis no perfil
 * test), para provar a invalidacao da chave publica.
 */
class DeleteAccountRevocationIntegrationTest extends IntegrationTestSupport {

    @MockitoBean
    private DistributedCache cache;

    private final Map<String, Object> store = new ConcurrentHashMap<>();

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
        // Varargs no Mockito: o matcher casa por elemento, nao pelo array.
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

    private int refreshStatus(Cookie refreshCookie) throws Exception {
        return mockMvc.perform(post("/auth/refresh-token")
                        .header("X-Requested-With", "XMLHttpRequest")
                        .cookie(refreshCookie))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    // A exclusão é por publicId: id sequencial na rota é 404 e a
    // conta fica intacta (regra do publicId em tudo que sai da API).
    @Test
    void exclusaoComIdSequencialRetorna404ENaoTocaNaConta() throws Exception {
        LoginResult login = registerConfirmAndLogin("delete-seq", "delete-seq@example.com");

        mockMvc.perform(delete("/users/1").cookie(login.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(delete("/users/999999").cookie(login.cookie())).andExpect(status().isNotFound());

        // A conta segue viva e a sessão válida.
        mockMvc.perform(get("/users/me").cookie(login.cookie())).andExpect(status().isOk());
    }

    // Regressão da #250 — coberto por este teste (auditoria #734).
    @Test
    void exclusaoRevogaJwtRefreshECachePublico() throws Exception {
        LoginResult login = registerConfirmAndLogin("delete-revoke", "delete-revoke@example.com");

        mockMvc.perform(get("/users/me").cookie(login.cookie())).andExpect(status().isOk());
        // Aquece o cache publico do portfolio.
        mockMvc.perform(get("/templates/by-username/delete-revoke")).andExpect(status().isOk());
        assertThat(store).containsKey("portfolio:public:delete-revoke");

        mockMvc.perform(delete("/users/" + login.userId()).cookie(login.cookie()))
                .andExpect(status().isNoContent());

        // JWT anterior nao autentica mais, sem esperar expirar.
        mockMvc.perform(get("/users/me").cookie(login.cookie())).andExpect(status().isUnauthorized());
        // Refresh anterior revogado.
        assertThat(refreshStatus(login.refreshCookie())).isEqualTo(401);
        // Portfolio publico nao vem do cache antigo.
        assertThat(store).doesNotContainKey("portfolio:public:delete-revoke");
        mockMvc.perform(get("/templates/by-username/delete-revoke")).andExpect(status().isNotFound());

        // O envio antigo de reativacao nao existe mais: era do
        // controller /emails, removido por inteiro na #750 — 404, e
        // nada ressuscita o refresh antigo. (A reativacao voltou na
        // #763 por outra porta: POST /auth/reactivate, coberto pelo
        // AccountReactivationIntegrationTest.)
        LoginResult other = registerConfirmAndLogin("delete-revoke-2", "delete-revoke-2@example.com");
        mockMvc.perform(post("/emails/send-reactivate-user")
                        .cookie(other.cookie())
                        .param("email", "delete-revoke@example.com"))
                .andExpect(status().isNotFound());

        assertThat(refreshStatus(login.refreshCookie())).isEqualTo(401);
    }
}
