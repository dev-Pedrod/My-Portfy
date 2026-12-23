package com.myportfy.authentication.application;

import com.myportfy.authentication.domain.ExternalProvider;

/**
 * Porta de provedor de identidade externa (Strategy + bean, como os
 * provedores de imagem/e-mail): provedor novo é um adaptador novo em
 * {@code infrastructure/oauth}, sem {@code if} de provedor no
 * núcleo. Sem adaptador registrado, o provedor está desabilitado e
 * não aparece em tela nenhuma.
 */
public interface ExternalIdentityProvider {

    ExternalProvider provider();

    /**
     * URL de autorização do provedor com state, desafio PKCE S256 e
     * nonce já embutidos pelo adaptador.
     */
    String authorizationUrl(String state, String codeChallenge, String nonce, String redirectUri);

    /**
     * Troca o código pelo perfil externo. O token de acesso do
     * provedor vive só dentro do adaptador, pelo tempo da chamada:
     * nunca é devolvido, persistido ou logado. O {@code nonce} da
     * tentativa vai junto: adaptador OIDC valida o nonce do ID
     * token contra ele; adaptador não-OIDC ignora.
     */
    ExternalProfile exchangeCode(String code, String codeVerifier, String redirectUri, String nonce);
}
