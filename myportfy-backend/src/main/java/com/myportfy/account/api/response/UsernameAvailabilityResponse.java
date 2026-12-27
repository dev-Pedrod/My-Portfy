package com.myportfy.account.api.response;

/**
 * Resposta da disponibilidade de username (#588): só o booleano.
 * Formato inválido, nome reservado e nome ocupado são a mesma
 * resposta ({@code available: false}), sem detalhar o motivo — e
 * nunca existe o equivalente para e-mail. O nome consultado não
 * volta na resposta (#926): quem chamou o digitou.
 */
public record UsernameAvailabilityResponse(boolean available) {}
