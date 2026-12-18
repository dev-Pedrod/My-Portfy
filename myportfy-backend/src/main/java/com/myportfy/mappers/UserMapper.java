package com.myportfy.mappers;

import com.myportfy.domain.User;
import com.myportfy.dto.user.UserCreateDto;
import com.myportfy.dto.user.UserGetDto;
import com.myportfy.dto.user.UserUpdateDto;

/**
 * Conversão explícita User ↔ DTO (antes ModelMapper por reflexão:
 * campo novo entrava/saía da API sem ninguém perceber). Aqui cada
 * campo exposto é uma decisão visível — em especial, senha e e-mail
 * nunca vão para o DTO de leitura.
 */
public final class UserMapper {

    private UserMapper() {
    }

    public static UserGetDto toDto(User user) {
        if (user == null) {
            return null;
        }
        UserGetDto dto = new UserGetDto();
        dto.setId(user.getId());
        dto.setCreatedAt(user.getCreatedAt());
        dto.setUpdatedAt(user.getUpdatedAt());
        dto.setDisabledAt(user.getDisabledAt());
        dto.setUsername(user.getUsername());
        dto.setFullName(user.getFullName());
        dto.setProfilePictureURL(user.getProfilePictureURL());
        dto.setGender(user.getGender());
        return dto;
    }

    public static User toEntity(UserCreateDto dto) {
        User user = new User();
        user.setEmail(dto.getEmail());
        user.setFullName(dto.getFullName());
        user.setUsername(dto.getUsername());
        user.setPassword(dto.getPassword() == null ? null : dto.getPassword().getPassword());
        user.setBirthDate(dto.getBirthDate());
        user.setGender(dto.getGender());
        return user;
    }

    public static User toEntity(UserUpdateDto dto) {
        User user = new User();
        user.setId(dto.getId());
        user.setUsername(dto.getUsername());
        user.setFullName(dto.getFullName());
        user.setBirthDate(dto.getBirthDate());
        user.setGender(dto.getGender());
        user.setEmail(dto.getEmail());
        return user;
    }
}
