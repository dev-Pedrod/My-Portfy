package com.myportfy.content.domain;

/**
 * Fato de domínio: um post acabou de ser criado (já persistido).
 * Quem reage (hoje: métricas de negócio) é um listener — o
 * PostService não conhece observabilidade.
 */
public record PostCreatedEvent(Long postId, Long authorId) {
}
