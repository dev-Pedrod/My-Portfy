package com.myportfy.account.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Dados da conta do usuário logado (GET/PUT /users/me), para as telas de
 * Perfil e Configurações. Inclui e-mail e status de confirmação, que o
 * UserResponse público não expõe. birthDate em yyyy-MM-dd (formato do
 * input type=date). O texto livre do gênero "Outro" (#589) volta nesta
 * resposta (#1128): a tela de edição do perfil o lê para preencher o
 * campo e o edita — na #926 ele foi omitido porque nenhuma tela o lia.
 * Nas respostas públicas (perfil, projeções de autor) ele segue ausente.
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
     * Texto livre do gênero "Outro" (#589): só existe com
     * {@code gender = OTHER} e só neste DTO da própria conta — a tela
     * de edição do perfil o lê e o edita (#1128). Projeções públicas
     * nunca o carregam.
     */
    private String genderDescription;

    private Boolean emailConfirmed;

    /**
     * Troca de e-mail pendente (#1057): o e-mail novo aguardando o
     * fluxo concluir e a etapa atual — só existem com troca
     * pendente (NON_NULL) e são o que a seção de e-mail das
     * Configurações exibe, com o cancelar.
     */
    private String pendingEmail;

    private com.myportfy.account.domain.EmailChangeStep emailChangeStep;

    /** Interações do perfil público visíveis (preferência do dono). */
    private Boolean showInteractions;

    /** Quem vê o contador de visualizações dos meus posts (#621). */
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibility;

    private String biography;

    /**
     * Escolha de avatar da conta (#1166): a tela de perfil a lê para
     * marcar o avatar atual no painel de escolha e o front resolve
     * foto > avatar > bolinha a partir dela nas demais telas.
     */
    private String avatarChoice;

    /**
     * Versão do locking otimista (#665): só existe neste DTO da
     * própria conta — é ela que a tela de perfil devolve no PUT
     * /users/me. O UserResponse público nunca a carrega.
     */
    private Long version;

    /**
     * Criação da própria conta (#964): a tela de Configurações exibe
     * "Membro desde" a partir deste campo. Só neste DTO — nas
     * projeções de terceiros a data da conta foi removida como
     * excesso (#925) e não volta.
     */
    private LocalDateTime createdAt;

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
            com.myportfy.account.domain.ViewCountVisibility viewCountVisibility,
            LocalDateTime createdAt,
            String pendingEmail,
            String avatarChoice) {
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
        this.createdAt = createdAt;
        this.pendingEmail = pendingEmail;
        this.avatarChoice = avatarChoice;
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
        dto.setCreatedAt(user.getCreatedAt());
        // A etapa da troca (#1057) é derivada no GET (UserService.me),
        // que enxerga os tokens; aqui só o pendente, sem etapa.
        dto.setPendingEmail(user.getPendingEmail());
        dto.setAvatarChoice(user.getAvatarChoice());
        return dto;
    }
}
