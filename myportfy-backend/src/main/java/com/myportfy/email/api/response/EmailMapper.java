package com.myportfy.email.api.response;

import com.myportfy.account.api.response.UserMapper;
import com.myportfy.email.domain.Email;

/** Conversão explícita Email ↔ DTO; ver {@link UserMapper}. */
public final class EmailMapper {

    private EmailMapper() {}

    public static EmailResponse toResponse(Email email) {
        if (email == null) {
            return null;
        }
        EmailResponse dto = new EmailResponse();
        dto.setId(email.getId());
        dto.setCreatedAt(email.getCreatedAt());
        dto.setUpdatedAt(email.getUpdatedAt());
        dto.setDisabledAt(email.getDisabledAt());
        dto.setEmailTo(email.getEmailTo());
        dto.setSubject(email.getSubject());
        dto.setContent(email.getContent());
        return dto;
    }

    public static Email toEntity(EmailResponse dto) {
        Email email = new Email();
        email.setEmailTo(dto.getEmailTo());
        email.setSubject(dto.getSubject());
        email.setContent(dto.getContent());
        return email;
    }
}
