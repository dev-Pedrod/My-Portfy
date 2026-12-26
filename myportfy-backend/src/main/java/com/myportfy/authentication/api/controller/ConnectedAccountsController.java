package com.myportfy.authentication.api.controller;

import com.myportfy.authentication.api.response.ExternalIdentityResponse;
import com.myportfy.authentication.application.ConnectedAccounts;
import com.myportfy.authentication.domain.ExternalProvider;
import java.util.List;
import java.util.Locale;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Contas conectadas do usuário logado (Configurações): listar e
 * desvincular provedores externos. O vínculo em si acontece pelo
 * fluxo OAuth com intenção de vínculo, nunca por aqui.
 */
@RestController
@RequestMapping("users/me/external-identities")
public class ConnectedAccountsController {

    private final ConnectedAccounts accounts;

    public ConnectedAccountsController(ConnectedAccounts accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    public List<ExternalIdentityResponse> listMine() {
        return accounts.listMine().stream().map(ExternalIdentityResponse::from).toList();
    }

    @DeleteMapping("/{provider}")
    public ResponseEntity<Void> unlink(@PathVariable String provider) {
        ExternalProvider parsed;
        try {
            parsed = ExternalProvider.valueOf(provider.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
        accounts.unlink(parsed);
        return ResponseEntity.noContent().build();
    }
}
