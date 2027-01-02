package com.myportfy.account.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.domain.Gender;
import com.myportfy.shared.api.response.ResponseBase;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class UserResponse extends ResponseBase {
    /** Identificador público opaco (#567); o id numérico herdado não é preenchido. */
    private java.util.UUID publicId;

    private String username;
    private String fullName;
    private String profilePictureURL;
    /** Gênero da conta; o avatar padrão não depende mais dele (#1166). */
    private Gender gender;
    /** Escolha de avatar da conta (#1166); null some do JSON. */
    private String avatarChoice;
    /** Quem olha segue este usuário (botão Seguir/Seguindo). */
    private boolean followedByMe;
    /** Quem olha silenciou este usuário (só a direção de quem olha). */
    private boolean mutedByMe;
    /** Quem olha bloqueou este usuário (só a direção de quem olha). */
    private boolean blockedByMe;

    /** Projeção JPQL (listagens): só os campos públicos do autor. */
    public UserResponse(
            java.util.UUID publicId,
            java.time.LocalDateTime createdAt,
            String username,
            String fullName,
            String profilePictureURL,
            Gender gender,
            String avatarChoice) {
        this.publicId = publicId;
        setCreatedAt(createdAt);
        this.username = username;
        this.fullName = fullName;
        this.profilePictureURL = profilePictureURL;
        this.gender = gender;
        this.avatarChoice = avatarChoice;
    }
}
