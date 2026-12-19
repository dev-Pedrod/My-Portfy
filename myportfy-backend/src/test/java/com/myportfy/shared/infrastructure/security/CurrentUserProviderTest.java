package com.myportfy.shared.infrastructure.security;
import com.myportfy.shared.infrastructure.security.CurrentUserProvider;

import com.myportfy.identity.domain.Role;
import com.myportfy.identity.api.UserPrincipal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class CurrentUserProviderTest {

    private final CurrentUserProvider provider = new CurrentUserProvider();

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void semAutenticacaoRetornaNull() {
        assertThat(provider.principal()).isNull();
        assertThat(provider.id()).isNull();
        assertThat(provider.username()).isNull();
    }

    @Test
    void resolvePrincipalLogado() {
        UserPrincipal principal = new UserPrincipal(7L, "maria", "x", Set.of(Role.USER));
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));

        assertThat(provider.principal()).isSameAs(principal);
        assertThat(provider.id()).isEqualTo(7L);
        assertThat(provider.username()).isEqualTo("maria");
    }
}
