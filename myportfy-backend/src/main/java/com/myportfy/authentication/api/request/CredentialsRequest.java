package com.myportfy.authentication.api.request;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CredentialsRequest {
    private String username;
    private String password;

    /**
     * Token do desafio anti-robô (#880): opcional no contrato —
     * o login só o exige depois do limiar de falhas do par
     * e-mail+IP; fora dessa janela ele é ignorado.
     */
    private String turnstileToken;
}
