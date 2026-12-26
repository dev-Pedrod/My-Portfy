package com.myportfy.account.api.response;

/**
 * Resposta da disponibilidade de username (#588): só o nome
 * normalizado e o booleano. Formato inválido, nome reservado e nome
 * ocupado são a mesma resposta ({@code available: false}), sem
 * detalhar o motivo — e nunca existe o equivalente para e-mail.
 */
public record UsernameAvailabilityResponse(String username, boolean available) {}
