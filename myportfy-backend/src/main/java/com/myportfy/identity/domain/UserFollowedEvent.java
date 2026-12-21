package com.myportfy.identity.domain;

/**
 * Alguém passou a seguir outro usuário (só na inserção de verdade:
 * follow repetido/idempotente não publica). A notificação agrupada
 * é responsabilidade do módulo notification, após o commit.
 */
public record UserFollowedEvent(Long followerId, Long followingId) {
}
