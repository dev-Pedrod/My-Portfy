package com.myportfy.email.api.response;

import com.myportfy.shared.api.response.ResponseBase;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class EmailResponse extends ResponseBase {

    @Email(message = "deve ser um endereço de e-mail bem formado.")
    private String emailTo;

    @NotNull(message = "O assunto não pode ser vazio.")
    @NotBlank(message = "O assunto não pode ser em branco.")
    private String subject;

    @NotNull(message = "O conteúdo não pode ser vazio")
    @NotBlank(message = "O conteúdo não pode ser em branco")
    private String content;
}
