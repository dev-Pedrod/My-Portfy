package com.myportfy.authentication.application;

/**
 * Contrato único de perfil externo, igual para todo provedor: id
 * estável no provedor, nome, e-mail, se o provedor declara o e-mail
 * verificado e a URL da foto. É tudo o que o núcleo guarda do
 * provedor — nenhum token chega aqui.
 */
public record ExternalProfile(
        String providerUserId, String name, String email, boolean emailVerified, String pictureUrl) {}
