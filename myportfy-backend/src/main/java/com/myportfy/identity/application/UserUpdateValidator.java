package com.myportfy.identity.application;
import com.myportfy.identity.api.UserUpdate;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.shared.api.FieldMessage;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.api.UserUpdateDto;
import com.myportfy.identity.infrastructure.UserRepository;
import com.myportfy.shared.api.NameValidator;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.ArrayList;
import java.util.List;

public class UserUpdateValidator implements ConstraintValidator<UserUpdate, UserUpdateDto> {

    private final UserRepository userRepository;

    private final CurrentUserProvider currentUser;

    public UserUpdateValidator(UserRepository userRepository, CurrentUserProvider currentUser) {
        this.currentUser = currentUser;
        this.userRepository = userRepository;
    }

    @Override
    public void initialize(UserUpdate constraintAnnotation) {
        ConstraintValidator.super.initialize(constraintAnnotation);
    }

    @Override
    public boolean isValid(UserUpdateDto object, ConstraintValidatorContext context) {

        List<FieldMessage> fieldMessages = new ArrayList<>();

        User userAux = userRepository.findByEmailIgnoreCase(object.getEmail());
        if (userAux != null && !currentUser.id().equals(userAux.getId()) ) {
            fieldMessages.add(new FieldMessage("email", "Este e-mail já esta em uso."));
        }

        if (object.getUsername() != null) {
            if (!NameValidator.validateUsername(object.getUsername())) {
                fieldMessages.add(new FieldMessage("username", "Use somente letras, números e .-_ entre as letras."));
            }
            if(userRepository.findByUsernameIgnoreCase(object.getUsername()) != null){
                fieldMessages.add(new FieldMessage("username", "Este nome de usuário já esta em uso."));
            }
        }
        if (object.getFullName() != null){
            if (!NameValidator.validateName(object.getFullName()))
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
