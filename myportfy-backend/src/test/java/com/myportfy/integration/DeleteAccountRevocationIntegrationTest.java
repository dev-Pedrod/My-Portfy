package com.myportfy.integration;

import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
        lenient().doAnswer(invocation ->
                        Optional.ofNullable(store.get(invocation.getArgument(0))))
                .when(cache).get(anyString(), any(Class.class));
        lenient().doAnswer(invocation -> {
                    store.put(invocation.getArgument(0), invocation.getArgument(1));
                    return null;
                })
                .when(cache).put(anyString(), any(), any(Duration.class));
        // Varargs no Mockito: o matcher casa por elemento, nao pelo array.
        lenient().doAnswer(invocation -> {
                    for (Object key : invocation.getArguments()) {
                        store.remove(key);
                    }
                    return null;
                })
                .when(cache).evict(anyString());
        lenient().doAnswer(invocation -> {
                    for (Object key : invocation.getArguments()) {
                        store.remove(key);
                    }
                    return null;
                })
                .when(cache).evict(anyString(), anyString());
        lenient().doAnswer(invocation -> {
                    String prefix = invocation.getArgument(0);
                    store.keySet().removeIf(key -> key.startsWith(prefix));
                    return null;
                })
                .when(cache).evictByPrefix(anyString());
        lenient().doAnswer(invocation ->
                        ((Supplier<?>) invocation.getArgument(3)).get())
                .when(cache).getOrLoad(anyString(), any(Duration.class),
                        any(Class.class), any());
    }

    private int refreshStatus(Cookie refreshCookie) throws Exception {
        return mockMvc.perform(post("/auth/refresh-token")
                        .header("X-Requested-With", "XMLHttpRequest")
                        .cookie(refreshCookie))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void exclusaoRevogaJwtRefreshECachePublico() throws Exception {
        LoginResult login = registerConfirmAndLogin(
                "delete-revoke", "delete-revoke@example.com");

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk());
        // Aquece o cache publico do portfolio.
        mockMvc.perform(get("/templates/by-username/delete-revoke"))
                .andExpect(status().isOk());
        assertThat(store).containsKey("portfolio:public:delete-revoke");

        mockMvc.perform(delete("/users/" + login.userId()).cookie(login.cookie()))
                .andExpect(status().isNoContent());

        // JWT anterior nao autentica mais, sem esperar expirar.
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isUnauthorized());
        // Refresh anterior revogado.
        assertThat(refreshStatus(login.refreshCookie())).isEqualTo(401);
        // Portfolio publico nao vem do cache antigo.
        assertThat(store).doesNotContainKey("portfolio:public:delete-revoke");
        mockMvc.perform(get("/templates/by-username/delete-revoke"))
                .andExpect(status().isNotFound());

        // Reativacao nao ressuscita o refresh antigo.
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(20),
                "delete-revoke@example.com", TokenPurpose.ACCOUNT_REACTIVATION));
        mockMvc.perform(get("/users/reactivate-user").param("token", token))
                .andExpect(status().isOk());
        entityManager.flush();
        entityManager.clear();

        assertThat(refreshStatus(login.refreshCookie())).isEqualTo(401);
        // Login novo apos reativacao funciona normalmente.
        LoginResult relogin = login("delete-revoke");
        mockMvc.perform(get("/users/me").cookie(relogin.cookie()))
                .andExpect(status().isOk());
    }
}
