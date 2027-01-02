package com.myportfy.account.api.request;

import com.myportfy.account.domain.Gender;
import com.myportfy.shared.api.response.ResponseBase;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

@Getter
@Setter
@UserCreate
@NoArgsConstructor
public class UserCreateRequest extends ResponseBase {

    @NotNull(message = "O e-mail não pode ser vazio.")
    @NotBlank(message = "O e-mail não pode ser em branco.")
    @Email(message = "Deve ser um endereço de e-mail bem formado.")
    private String email;

    @NotNull(message = "O nome não pode ser vazio.")
    @NotBlank(message = "O nome não pode ser em branco.")
    @Length(min = 2, max = 55, message = "O tamanho deve ser entre 2 e 55 caracteres.")
    private String fullName;

    @NotNull(message = "O nome de usuário não pode ser vazio.")
    @NotBlank(message = "O nome de usuário não pode ser em branco.")
    @Length(min = 3, max = 16, message = "O tamanho deve ser entre 3 e 16 caracteres.")
    private String username;

    @Valid
    private PasswordRequest password;

    private LocalDate birthDate;
    private Gender gender;

    /**
     * Escolha de avatar da etapa 2 do cadastro (#1166): documento
     * JSON da galeria Personas ou do montador, validado por {@link
     * com.myportfy.account.domain.AvatarChoice} no validador do
     * cadastro. Ausente ou vazio = avatar padrão (bolinha).
     */
    @Length(max = 400, message = "A escolha de avatar é inválida.")
    private String avatarChoice;

    /** Texto livre do gênero "Outro" (#589); o back só grava com gender = OTHER. */
    @Length(max = 60, message = "A descrição do gênero deve ter no máximo 60 caracteres.")
    private String genderDescription;

    /**
     * Token do desafio anti-robô (#880): verificado no servidor
     * antes de criar a conta; sem token válido, 403
     * CAPTCHA_REQUIRED/CAPTCHA_INVALID e nenhuma conta nasce.
     * Opcional no contrato só para a transição de clientes antigos
     * — com o desafio ligado no ambiente, ausente já reprova.
     */
    private String turnstileToken;
}
