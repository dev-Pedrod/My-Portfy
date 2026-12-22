package com.myportfy.account.api.request;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.myportfy.account.domain.Gender;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import java.util.Date;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

/**
 * Edição do próprio perfil (PUT /users/me). Username e e-mail são
 * imutáveis por este endpoint (não são aceitos aqui; campos extras no
 * corpo são ignorados). fullName é obrigatório; birthDate/gender são
 * opcionais e só são alterados quando enviados (não-nulos).
 */
@Getter
@Setter
@NoArgsConstructor
public class UserMeUpdateRequest {

    @NotBlank(message = "O nome não pode ser em branco.")
    @Length(min = 2, max = 55, message = "O tamanho deve ser entre 2 e 55 caracteres.")
    @Pattern(regexp = "^[a-zA-ZÀ-ú]+([ ']?[a-zA-ZÀ-ú])*$", message = "Use somente letras.")
    private String fullName;

    @PastOrPresent(message = "A data de nascimento não pode ser no futuro.")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private Date birthDate;

    private Gender gender;

    /** Preferência de exibição das interações; null = não altera. */
    private Boolean showInteractions;
}
