package com.myportfy.authentication.domain;

/**
 * Provedor de identidade externa do login social. FAKE é o provedor
 * falso dos testes/E2E (perfis test/e2e) e nunca é habilitado em
 * dev/produção.
 */
public enum ExternalProvider {
    GOOGLE,
    GITHUB,
    LINKEDIN,
    FAKE
}
