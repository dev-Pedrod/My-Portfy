package com.myportfy.account.api.response;

import com.myportfy.account.api.request.UserCreateRequest;
import com.myportfy.account.domain.AvatarChoice;
import com.myportfy.account.domain.User;

/**
 * Conversão explícita User ↔ DTO (antes ModelMapper por reflexão:
 * campo novo entrava/saía da API sem ninguém perceber). Aqui cada
 * campo exposto é uma decisão visível — em especial, senha e e-mail
 * nunca vão para o DTO de leitura.
 */
public final class UserMapper {

    private UserMapper() {}

    /**
     * Autor enxuto (#925) para as respostas de conteúdo (post/comentário
     * criados ou editados): sem a data de criação da conta e sem flags de
     * relação, como nas projeções de leitura.
     */
    public static AuthorResponse toAuthorResponse(User user) {
        if (user == null) {
            return null;
        }
        AuthorResponse dto = new AuthorResponse();
        dto.setPublicId(user.getPublicId());
        dto.setUsername(user.getUsername());
        dto.setFullName(user.getFullName());
        dto.setProfilePictureURL(user.getProfilePictureURL());
        dto.setGender(user.getGender());
        dto.setAvatarChoice(user.getAvatarChoice());
        return dto;
    }

    public static UserResponse toResponse(User user) {
        if (user == null) {
            return null;
        }
        UserResponse dto = new UserResponse();
        dto.setPublicId(user.getPublicId());
        dto.setCreatedAt(user.getCreatedAt());
        dto.setUsername(user.getUsername());
        dto.setFullName(user.getFullName());
        dto.setProfilePictureURL(user.getProfilePictureURL());
        dto.setGender(user.getGender());
        dto.setAvatarChoice(user.getAvatarChoice());
        return dto;
    }

    public static User toEntity(UserCreateRequest dto) {
        User user = new User();
        user.setEmail(dto.getEmail());
        user.setFullName(dto.getFullName());
        user.setUsername(dto.getUsername());
        user.setPassword(dto.getPassword() == null ? null : dto.getPassword().getPassword());
        user.setBirthDate(dto.getBirthDate());
        user.setGender(dto.getGender());
        user.setGenderDescription(User.normalizeGenderDescription(dto.getGender(), dto.getGenderDescription()));
        // O validador do cadastro já recusou documento inválido;
        // aqui só entra a forma canônica (ou null, sem escolha).
        user.setAvatarChoice(AvatarChoice.canonicalize(dto.getAvatarChoice()));
        return user;
    }
}
