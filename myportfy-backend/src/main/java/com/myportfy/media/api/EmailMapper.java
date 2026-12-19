package com.myportfy.media.api;
import com.myportfy.identity.api.UserMapper;

import com.myportfy.media.domain.Email;
import com.myportfy.media.api.EmailDto;

/** Conversão explícita Email ↔ DTO; ver {@link UserMapper}. */
public final class EmailMapper {

    private EmailMapper() {
    }

    public static EmailDto toDto(Email email) {
        if (email == null) {
            return null;
        }
        EmailDto dto = new EmailDto();
        dto.setId(email.getId());
        dto.setCreatedAt(email.getCreatedAt());
        dto.setUpdatedAt(email.getUpdatedAt());
        dto.setDisabledAt(email.getDisabledAt());
        dto.setEmailTo(email.getEmailTo());
        dto.setSubject(email.getSubject());
        dto.setContent(email.getContent());
        return dto;
    }

    public static Email toEntity(EmailDto dto) {
        Email email = new Email();
        email.setEmailTo(dto.getEmailTo());
        email.setSubject(dto.getSubject());
        email.setContent(dto.getContent());
        return email;
    }
}
