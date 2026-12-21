package com.myportfy.identity.application;
import com.myportfy.identity.api.UserCreate;

import com.myportfy.shared.api.FieldMessage;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.api.UserCreateDto;
import com.myportfy.identity.infrastructure.UserRepository;
import com.myportfy.shared.api.NameValidator;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.ArrayList;
import java.util.List;

public class UserCreateValidator implements ConstraintValidator<UserCreate, UserCreateDto> {

    private final UserRepository userRepository;

    public UserCreateValidator(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public void initialize(UserCreate constraintAnnotation) {
        ConstraintValidator.super.initialize(constraintAnnotation);
    }

    @Override
    public boolean isValid(UserCreateDto object, ConstraintValidatorContext context) {
        List<FieldMessage> fieldMessages = new ArrayList<>();

        // Null e tamanho são rejeitados pelas constraints do DTO no
        // mesmo passe; aqui só não pode quebrar (NPE) nem ir ao banco
        // com entrada que já vai ser recusada.
        User userAux = object.getEmail() == null
                ? null
                : userRepository.findByEmailIgnoreCase(object.getEmail());
        if (userAux != null) {
            fieldMessages.add(new FieldMessage("email", "Este e-mail já esta em uso."));
        }

        if (!NameValidator.validateUsername(object.getUsername())) {
            fieldMessages.add(new FieldMessage("username", "Use somente letras, números e .-_ entre as letras."));
        }
        if(object.getUsername() != null
                && userRepository.findByUsernameIgnoreCase(object.getUsername()) != null){
            fieldMessages.add(new FieldMessage("username", "Este nome de usuário já esta em uso."));
        }

        if (!NameValidator.validateName(object.getFullName())){
            fieldMessages.add(new FieldMessage("fullName", "Use somente letras."));
        }

        for (FieldMessage e : fieldMessages) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate(e.getMessage()).addPropertyNode(e.getFieldName())
                    .addConstraintViolation();
        }
        return fieldMessages.isEmpty();
    }
}
