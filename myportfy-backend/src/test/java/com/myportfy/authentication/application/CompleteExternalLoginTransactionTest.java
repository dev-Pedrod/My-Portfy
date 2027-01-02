package com.myportfy.authentication.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.myportfy.account.application.ExternalUserRegistration;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.authentication.infrastructure.OAuthProperties;
import com.myportfy.authentication.infrastructure.oauth.ExternalProviderRegistry;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorization;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorizationStore;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;

/**
 * Fronteira transacional do callback (#507): a troca do código no
 * provedor (HTTP) acontece ANTES de qualquer transação ser aberta;
 * a transação só envolve a resolução/persistência.
 */
class CompleteExternalLoginTransactionTest {

    @Test
    void trocaDoCodigoAconteceAntesDeAbrirTransacao() {
        List<String> events = new ArrayList<>();

        ExternalIdentityProvider adapter = mock(ExternalIdentityProvider.class);
        when(adapter.exchangeCode(anyString(), any(), anyString(), any())).thenAnswer(invocation -> {
            events.add("exchange");
            return new ExternalProfile("fake-123", "Fake User", "fake@example.com", true, null);
        });

        ExternalProviderRegistry registry = mock(ExternalProviderRegistry.class);
        when(registry.find(ExternalProvider.FAKE)).thenReturn(Optional.of(adapter));

        PendingAuthorizationStore pendingStore = mock(PendingAuthorizationStore.class);
        when(pendingStore.read(any()))
                .thenReturn(Optional.of(new PendingAuthorization(
                        ExternalProvider.FAKE, "state-1", "verifier", "nonce", false, null, 4_102_444_800L)));

        ExternalIdentityRepository identities = mock(ExternalIdentityRepository.class);
        when(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-123"))
                .thenReturn(Optional.of(new ExternalIdentity(
                        7L, ExternalProvider.FAKE, "fake-123", "fake@example.com", true, LocalDateTime.now())));

        UserService users = mock(UserService.class);
        when(users.findById(7L)).thenReturn(new User());

        RateLimiter rateLimiter = mock(RateLimiter.class);
        when(rateLimiter.tryAcquire(anyString(), anyInt(), any())).thenReturn(new RateLimiter.Decision(true, 0));

        ClientIpResolver clientIp = mock(ClientIpResolver.class);
        when(clientIp.resolve(any())).thenReturn("127.0.0.1");

        OAuthProperties oauth = mock(OAuthProperties.class);
        when(oauth.redirectUri(anyString())).thenReturn("https://example.com/callback");

        PlatformTransactionManager transactionManager = mock(PlatformTransactionManager.class);
        when(transactionManager.getTransaction(any(TransactionDefinition.class)))
                .thenAnswer(invocation -> {
                    events.add("transaction");
                    return mock(TransactionStatus.class);
                });

        CompleteExternalLogin complete = new CompleteExternalLogin(
                registry,
                pendingStore,
                identities,
                users,
                mock(ExternalUserRegistration.class),
                mock(ExternalAccountCreator.class),
                oauth,
                rateLimiter,
                clientIp,
                mock(CurrentUserProvider.class),
                transactionManager);

        CompleteExternalLogin.Result result =
                complete.complete(ExternalProvider.FAKE, "code-1", "state-1", mock(HttpServletRequest.class));

        assertThat(result.outcome()).isEqualTo(CompleteExternalLogin.Outcome.LOGGED_IN);
        // A ordem prova a separação: HTTP primeiro, transação depois.
        assertThat(events).containsExactly("exchange", "transaction");
    }
}
