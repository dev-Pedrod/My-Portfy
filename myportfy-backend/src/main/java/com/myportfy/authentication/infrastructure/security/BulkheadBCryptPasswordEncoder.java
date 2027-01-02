package com.myportfy.authentication.infrastructure.security;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * BCrypt com bulkhead: todo {@code encode}/{@code matches} da
 * aplicação (login, cadastro, troca/reset de senha) passa pelo
 * semáforo de hashes simultâneos. Continua sendo um
 * {@link BCryptPasswordEncoder} para quem injeta o tipo concreto.
 */
public class BulkheadBCryptPasswordEncoder extends BCryptPasswordEncoder {

    private final PasswordHashBulkhead bulkhead;

    public BulkheadBCryptPasswordEncoder(PasswordHashBulkhead bulkhead) {
        this.bulkhead = bulkhead;
    }

    @Override
    public String encode(CharSequence rawPassword) {
        return bulkhead.execute(() -> super.encode(rawPassword));
    }

    @Override
    public boolean matches(CharSequence rawPassword, String encodedPassword) {
        return bulkhead.execute(() -> super.matches(rawPassword, encodedPassword));
    }
}
