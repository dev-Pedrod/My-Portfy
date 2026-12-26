package com.myportfy.account.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Dados da conta do usuário logado (GET/PUT /users/me), para as telas de
 * Perfil e Configurações. Inclui e-mail e status de confirmação, que o
 * UserResponse público não expõe. birthDate em yyyy-MM-dd (formato do
 * input type=date).
 */
@Getter
@Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class UserMeResponse {
    /** Identificador público opaco (#567); o id numérico não sai da API. */
    private java.util.UUID publicId;

    private String username;
    private String fullName;
    private String email;
    private String profilePictureURL;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate birthDate;

    private Gender gender;

    /**
     * Texto livre do gênero "Outro" (#589): só na resposta da própria
     * conta — o UserResponse público nunca o carrega.
     */
    private String genderDescription;

    private Boolean emailConfirmed;
    /** Interações do perfil público visíveis (preferência do dono). */
    private Boolean showInteractions;

    /** Quem vê o contador de visualizações dos meus posts (#621). */
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibility;

    private String biography;

    /**
     * Versão do locking otimista (#665): só existe neste DTO da
     * própria conta — é ela que a tela de perfil devolve no PUT
     * /users/me. O UserResponse público nunca a carrega.
     */
    private Long version;

    /** Projecao JPQL de GET /users/me: so as colunas da tela. */
    public UserMeResponse(
            java.util.UUID publicId,
            String username,
            String fullName,
            String email,
            String profilePictureURL,
            LocalDate birthDate,
            Gender gender,
            String genderDescription,
            Boolean isEmailEnabled,
            Boolean showInteractions,
            String biography,
            Long version,
            com.myportfy.account.domain.ViewCountVisibility viewCountVisibility) {
        this.publicId = publicId;
        this.username = username;
        this.fullName = fullName;
        this.email = email;
        this.profilePictureURL = profilePictureURL;
        this.birthDate = birthDate;
        this.gender = gender;
        this.genderDescription = genderDescription;
        this.emailConfirmed = Boolean.TRUE.equals(isEmailEnabled);
        this.showInteractions = !Boolean.FALSE.equals(showInteractions);
        this.biography = biography;
        this.version = version;
        this.viewCountVisibility = viewCountVisibility == null
                ? com.myportfy.account.domain.ViewCountVisibility.ONLY_AUTHOR
                : viewCountVisibility;
    }

    public static UserMeResponse from(User user) {
        UserMeResponse dto = new UserMeResponse();
        dto.setPublicId(user.getPublicId());
        dto.setUsername(user.getUsername());
        dto.setFullName(user.getFullName());
        dto.setEmail(user.getEmail());
        dto.setProfilePictureURL(user.getProfilePictureURL());
        dto.setBirthDate(user.getBirthDate());
        dto.setGender(user.getGender());
        dto.setGenderDescription(user.getGenderDescription());
        dto.setEmailConfirmed(Boolean.TRUE.equals(user.getIsEmailEnabled()));
        dto.setShowInteractions(user.isShowInteractions());
        dto.setViewCountVisibility(
                user.getViewCountVisibility() == null
                        ? com.myportfy.account.domain.ViewCountVisibility.ONLY_AUTHOR
                        : user.getViewCountVisibility());
        dto.setBiography(user.getBiography());
        dto.setVersion(user.getVersion());
        return dto;
    }
}
