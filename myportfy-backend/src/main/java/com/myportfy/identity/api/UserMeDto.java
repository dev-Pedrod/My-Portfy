package com.myportfy.identity.api;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.domain.Gender;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.Date;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

/**
 * Dados da conta do usuário logado (GET/PUT /users/me), para as telas de
 * Perfil e Configurações. Inclui e-mail e status de confirmação, que o
 * UserGetDto público não expõe. birthDate em yyyy-MM-dd (formato do
 * input type=date).
 */
@Getter @Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class UserMeDto {
    private Long id;
    private String username;
    private String fullName;
    private String email;
    private String profilePictureURL;
    @JsonFormat(pattern = "yyyy-MM-dd")
    private Date birthDate;
    private Gender gender;
    private Boolean emailConfirmed;

    public static UserMeDto from(User user) {
        UserMeDto dto = new UserMeDto();
        dto.setId(user.getId());
        dto.setUsername(user.getUsername());
        dto.setFullName(user.getFullName());
        dto.setEmail(user.getEmail());
        dto.setProfilePictureURL(user.getProfilePictureURL());
        dto.setBirthDate(user.getBirthDate());
        dto.setGender(user.getGender());
        dto.setEmailConfirmed(Boolean.TRUE.equals(user.getIsEmailEnabled()));
        return dto;
    }
}
