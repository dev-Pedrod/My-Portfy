package com.myportfy.account.api.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

/**
 * Troca de senha do usuário logado (PUT /users/me/password). As regras
 * de complexidade da nova senha (maiúsculas, minúsculas, números e
 * caracteres especiais) e a
 * igualdade com a confirmação são validadas no serviço, reusando as
 * mesmas regras do cadastro.
 */
@Getter
@Setter
@NoArgsConstructor
public class ChangePasswordRequest {

    @NotBlank(message = "A senha atual não pode ser em branco.")
    private String currentPassword;

    @NotBlank(message = "A nova senha não pode ser em branco.")
    @Length(min = 8, max = 32, message = "O tamanho deve ser entre 8 e 32 caracteres.")
    private String newPassword;

    @NotBlank(message = "A confirmação não pode ser em branco.")
    @Length(min = 8, max = 32, message = "O tamanho deve ser entre 8 e 32 caracteres.")
    private String confirmPassword;
}
