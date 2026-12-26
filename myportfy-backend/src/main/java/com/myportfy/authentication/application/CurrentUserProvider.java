package com.myportfy.authentication.application;

import com.myportfy.account.domain.Role;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Ponto único de resolução do usuário autenticado. Controllers,
 * services e validators dependem desta classe em vez de acessar o
 * {@link SecurityContextHolder} diretamente (ou via UserService),
 * o que mantém a regra "quem está logado" num lugar só e facilita
 * testar com um principal fixo.
 */
@Component
public class CurrentUserProvider {

    /** Principal logado, ou null sem autenticação válida. */
    public UserPrincipal principal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return null;
        }
        return principal;
    }

    public Long id() {
        UserPrincipal principal = principal();
        return principal == null ? null : principal.getId();
    }

    public boolean hasRole(Role role) {
        UserPrincipal principal = principal();
        return principal != null && principal.hasRole(role);
    }

    public String username() {
        UserPrincipal principal = principal();
        return principal == null ? null : principal.getUsername();
    }
}
