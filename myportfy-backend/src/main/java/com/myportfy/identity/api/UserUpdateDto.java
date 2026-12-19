package com.myportfy.identity.api;

import com.myportfy.identity.domain.Gender;
import com.myportfy.shared.api.DtoDomain;
import com.myportfy.identity.api.UserUpdate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

import jakarta.validation.constraints.Email;
import java.util.Date;

@Getter
@Setter
@UserUpdate
@NoArgsConstructor
public class UserUpdateDto extends DtoDomain {

    @Length(min = 2, max = 16, message = "O tamanho deve ser entre 2 e 16 caracteres.")
    private String username;
    @Length(min = 2, max = 55, message = "O tamanho deve ser entre 2 e 55 caracteres.")
    private String fullName;
    private Date birthDate;
    private Gender gender;
    @Email(message = "Deve ser um endereço de e-mail bem formado.")
    @Length(min = 1, message = "O email não pode ser em branco.")
    private String email;
}
