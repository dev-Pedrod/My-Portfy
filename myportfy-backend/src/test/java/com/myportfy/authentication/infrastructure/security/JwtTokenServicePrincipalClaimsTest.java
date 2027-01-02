package com.myportfy.authentication.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Role;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.authentication.infrastructure.CookieProperties;
import com.myportfy.authentication.infrastructure.JwtProperties;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * O access token carrega id e roles nas claims para o filtro montar o
 * principal sem reler _user a cada requisicao.
 */
class JwtTokenServicePrincipalClaimsTest {

    private final JwtTokenService jwt = new JwtTokenService(
            new JwtProperties(
                    "segredo-de-teste-com-mais-de-64-caracteres-para-hs512-0123456789", 900_000, 2_592_000_000L),
            new CookieProperties(false, "Lax", "/auth"));

    @Test
    void principalVoltaDasClaimsSemBanco() {
        String token = jwt.generateToken(new UserPrincipal(42L, "maria", Set.of(Role.USER, Role.ADMIN)));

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
        String token = jwt.generateToken(new UserPrincipal(42L, "maria", Set.of(Role.USER)));

        assertThat(jwt.principalFromToken(token + "x")).isNull();
        assertThat(jwt.principalFromToken("lixo")).isNull();
    }
}
