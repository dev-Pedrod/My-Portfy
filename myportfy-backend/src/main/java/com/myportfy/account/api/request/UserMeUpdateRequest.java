package com.myportfy.account.api.request;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.myportfy.account.domain.Gender;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PastOrPresent;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

/**
 * Edição do próprio perfil (PUT /users/me). fullName é obrigatório;
 * birthDate/gender/biography/username são opcionais e só são alterados
 * quando enviados (não-nulos). O e-mail só é alterado enquanto não
 * confirmado; depois de confirmado ele é imutável por aqui.
 */
@Getter
@Setter
@NoArgsConstructor
public class UserMeUpdateRequest {

    /**
     * Nome completo; obrigatório, mas sem constraint de formato
     * aqui de propósito (#983): quem valida é o caso de uso, e só
     * quando o nome muda — o {@code ProfileUpdater} aplica o
     * {@code NameValidator} (a régua do cadastro) ao nome alterado.
     * Uma anotação neste DTO barraria também o nome INALTERADO que
     * o front sempre envia, travando a edição de contas legadas
     * fora da régua atual (mesmo raciocínio do username na #959).
     */
    @NotBlank(message = "O nome não pode ser em branco.")
    private String fullName;

    @PastOrPresent(message = "A data de nascimento não pode ser no futuro.")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate birthDate;

    private Gender gender;

    /**
     * Texto livre do gênero "Outro" (#589); null = não altera. Só é
     * gravado com o gênero efetivo em OTHER — trocar para MALE/FEMALE
     * limpa o texto, mesmo sem este campo no request.
     */
    @Length(max = 60, message = "A descrição do gênero deve ter no máximo 60 caracteres.")
    private String genderDescription;

    /** Preferência de exibição das interações; null = não altera. */
    private Boolean showInteractions;

    /** Quem vê o contador de visualizações dos meus posts (#621); null = não altera. */
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibility;

    /**
     * Novo username; null = não altera. Sem constraint de formato aqui
     * de propósito (#959): quem valida é o caso de uso, e só quando o
     * nome muda — o {@code ProfileUpdater} aplica o {@code NameValidator}
     * (a régua do cadastro) ao username alterado. Uma anotação neste
     * DTO barraria também o username INALTERADO que o front sempre
     * envia, travando a edição de contas legadas fora da régua atual.
     * Unicidade e reservados também são validados no serviço.
     */
    private String username;

    /**
     * Novo e-mail; null = não altera. Só vale com o e-mail atual
     * não confirmado. Sem constraint de formato aqui de propósito
     * (#997): quem valida é o caso de uso, e só quando o e-mail
     * muda — o {@code ProfileUpdater} aplica o {@code EmailValidator}
     * (a constraint {@code @Email}, régua do cadastro) ao e-mail
     * alterado. Uma anotação neste DTO barraria também o e-mail
     * INALTERADO com espaços nas pontas que o front pode enviar,
     * travando a edição de quem não trocou nada (mesmo raciocínio
     * do nome na #983 e do username na #959).
     */
    private String email;

    /** Biografia do perfil social (não é a headline do portfólio); null = não altera. */
    @Length(max = 160, message = "A biografia deve ter no máximo 160 caracteres.")
    private String biography;

    /**
     * Versão que a tela carregou no GET /users/me (#665). Opcional:
     * cliente antigo não manda e a edição segue sem a checagem dele —
     * o {@code @Version} da entidade continua protegendo no flush.
     */
    private Long version;
}
