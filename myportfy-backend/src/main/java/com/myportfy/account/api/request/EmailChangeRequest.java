package com.myportfy.account.api.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Pedido de troca de e-mail (POST /users/me/email-change, #1057).
 * Sem constraint de formato no e-mail de propósito (mesmo
 * raciocínio do #997): quem valida é o caso de uso, com o
 * {@code EmailValidator} do cadastro como fonte única.
 */
@Getter
@Setter
@NoArgsConstructor
public class EmailChangeRequest {

    @NotBlank(message = "Informe o novo e-mail.")
    private String newEmail;

    @NotBlank(message = "A senha atual não pode ser em branco.")
    private String currentPassword;
}
