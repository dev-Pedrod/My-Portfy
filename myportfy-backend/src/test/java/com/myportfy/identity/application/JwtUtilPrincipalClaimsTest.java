package com.myportfy.identity.application;

import com.myportfy.identity.api.UserPrincipal;
import com.myportfy.identity.domain.Role;
import com.myportfy.identity.infrastructure.CookieProperties;
import com.myportfy.identity.infrastructure.JwtProperties;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * O access token carrega id e roles nas claims para o filtro montar o
 * principal sem reler _user a cada requisicao.
 */
class JwtUtilPrincipalClaimsTest {

    private final JwtUtil jwt = new JwtUtil(
            new JwtProperties("segredo-de-teste-com-mais-de-64-caracteres-para-hs512-0123456789", 900_000, 2_592_000_000L),
            new CookieProperties(false, "Lax", "/auth"));

    @Test
    void principalVoltaDasClaimsSemBanco() {
        String token = jwt.generateToken(
                new UserPrincipal(42L, "maria", Set.of(Role.USER, Role.ADMIN)));

        UserPrincipal principal = jwt.principalFromToken(token);

        assertThat(principal).isNotNull();
        assertThat(principal.getId()).isEqualTo(42L);
        assertThat(principal.getUsername()).isEqualTo("maria");
        assertThat(principal.getRoles()).containsExactlyInAnyOrder(Role.USER, Role.ADMIN);
        assertThat(principal.hasRole(Role.ADMIN)).isTrue();
        assertThat(principal.getPassword()).isNull();
    }

    @Test
    void tokenAdulteradoNaoMontaPrincipal() {
        String token = jwt.generateToken(
                new UserPrincipal(42L, "maria", Set.of(Role.USER)));

        assertThat(jwt.principalFromToken(token + "x")).isNull();
        assertThat(jwt.principalFromToken("lixo")).isNull();
    }
}
