package com.myportfy.account.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.domain.Gender;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Autor/ator enxuto aninhado nas leituras de conteúdo (#925): só o que as
 * telas exibem — identidade pública e avatar. A data de criação da conta e
 * as flags de relação do {@link UserResponse} completo NÃO viajam aqui: a
 * folha de reações, os comentários, as notificações e os posts não leem
 * nenhum deles (auditoria de minimização, rodada 1). {@code mutedByMe} e
 * {@code blockedByMe} nem existem neste tipo; {@code followedByMe} é
 * anulável e só a projeção do feed o preenche (botão Seguir das
 * sugestões) — nas demais superfícies fica null e some do JSON.
 */
@Getter
@Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class AuthorResponse {

    /** Id interno para indexar lotes em memória; nunca serializado (padrão do PostResponse). */
    @JsonIgnore
    private Long id;

    /** Identificador público opaco (#567); o id numérico acima não sai da API. */
    private java.util.UUID publicId;

    private String username;
    private String fullName;
    private String profilePictureURL;
    /** Gênero da conta; o avatar padrão não depende mais dele (#1166). */
    private Gender gender;
    /**
     * Escolha de avatar da conta (#1166): o front resolve foto >
     * avatar escolhido > bolinha a partir dela; null some do JSON.
     */
    private String avatarChoice;
    /** Quem olha segue este autor — só o feed preenche; null some do JSON. */
    private Boolean followedByMe;

    /** Autor a partir das colunas públicas projetadas. */
    public AuthorResponse(
            java.util.UUID publicId,
            String username,
            String fullName,
            String profilePictureURL,
            Gender gender,
            String avatarChoice) {
        this.publicId = publicId;
        this.username = username;
        this.fullName = fullName;
        this.profilePictureURL = profilePictureURL;
        this.gender = gender;
        this.avatarChoice = avatarChoice;
    }

    /** Projeção JPQL de autores em lote: o id interno indexa o lote, sem sair da API. */
    public AuthorResponse(
            Long id,
            java.util.UUID publicId,
            String username,
            String fullName,
            String profilePictureURL,
            Gender gender,
            String avatarChoice) {
        this(publicId, username, fullName, profilePictureURL, gender, avatarChoice);
        this.id = id;
    }
}
