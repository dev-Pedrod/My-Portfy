package com.myportfy.account.application;

import com.myportfy.account.api.request.UserCreate;
import com.myportfy.account.api.request.UserCreateRequest;
import com.myportfy.account.domain.AvatarChoice;
import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.platform.api.validation.NameValidator;
import com.myportfy.shared.api.response.FieldMessage;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.ArrayList;
import java.util.List;

public class UserCreateValidator implements ConstraintValidator<UserCreate, UserCreateRequest> {

    private final UserRepository userRepository;

    public UserCreateValidator(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public void initialize(UserCreate constraintAnnotation) {
        ConstraintValidator.super.initialize(constraintAnnotation);
    }

    @Override
    public boolean isValid(UserCreateRequest object, ConstraintValidatorContext context) {
        List<FieldMessage> fieldMessages = new ArrayList<>();

        // Null e tamanho são rejeitados pelas constraints do DTO no
        // mesmo passe; aqui só não pode quebrar (NPE) nem ir ao banco
        // com entrada que já vai ser recusada.
        if (object.getEmail() != null && userRepository.existsByEmailIgnoreCase(object.getEmail())) {
            fieldMessages.add(new FieldMessage("email", "Este e-mail já esta em uso."));
        }

        if (!NameValidator.validateUsername(object.getUsername())) {
            fieldMessages.add(new FieldMessage("username", "Use somente letras, números e .-_ entre as letras."));
        }
        // Reservado responde igual a ocupado (#588): a lista é a
        // mesma consultada pelo endpoint de disponibilidade.
        if (object.getUsername() != null
                && (ReservedUsernames.isReserved(object.getUsername())
                        || userRepository.existsByUsernameIgnoreCase(object.getUsername()))) {
            fieldMessages.add(new FieldMessage("username", "Este nome de usuário já esta em uso."));
        }

        if (!NameValidator.validateName(object.getFullName())) {
            fieldMessages.add(new FieldMessage("fullName", "Use somente letras."));
        }

        // Escolha de avatar do cadastro (#1166): ausente/vazia é a
        // bolinha; presente, precisa estar nas listas da biblioteca.
        if (!AvatarChoice.isValid(object.getAvatarChoice())) {
            fieldMessages.add(new FieldMessage("avatarChoice", "Escolha de avatar inválida."));
        }

        for (FieldMessage e : fieldMessages) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate(e.getMessage())
                    .addPropertyNode(e.getFieldName())
                    .addConstraintViolation();
        }
        return fieldMessages.isEmpty();
    }
}
