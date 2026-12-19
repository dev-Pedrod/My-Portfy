package com.myportfy.identity.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.identity.domain.Gender;
import com.myportfy.shared.api.DtoDomain;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

@Getter @Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class UserGetDto extends DtoDomain {
    private String username;
    private String fullName;
    private String profilePictureURL;
    /** Para o front escolher o avatar padrão quando não há foto. */
    private Gender gender;
}
