package com.myportfy.services;

import com.myportfy.domain.ConfirmationToken;
import com.myportfy.dto.PasswordDto;

/** Tokens de confirmação/reset/reativação. Só operações reais (ISP). */
public interface IConfirmationTokenService {
    boolean create(ConfirmationToken object);
    ConfirmationToken update(ConfirmationToken object);
    ConfirmationToken findByToken(String token);
    void validateAndConfirmAccount(String token);
    void validateAndConfirmUpdatePassword(String token, PasswordDto password);
    void validateAndConfirmResetPassword(String token, PasswordDto password);
    void validateAndReactivateUser(String token);
    boolean isValidToken(ConfirmationToken token);
}
