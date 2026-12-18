package com.myportfy.utils.validators.user;

import com.myportfy.controllers.exceptions.FieldMessage;
import com.myportfy.domain.User;
import com.myportfy.dto.user.UserUpdateDto;
import com.myportfy.repositories.UserRepository;
import com.myportfy.services.IUserService;
import com.myportfy.utils.validators.NameValidator;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.ArrayList;
import java.util.List;

public class UserUpdateValidator implements ConstraintValidator<UserUpdate, UserUpdateDto> {

    private final UserRepository userRepository;
    private final IUserService userService;

    public UserUpdateValidator(UserRepository userRepository, IUserService userService) {
        this.userRepository = userRepository;
        this.userService = userService;
    }

    @Override
    public void initialize(UserUpdate constraintAnnotation) {
        ConstraintValidator.super.initialize(constraintAnnotation);
    }

    @Override
    public boolean isValid(UserUpdateDto object, ConstraintValidatorContext context) {

        List<FieldMessage> fieldMessages = new ArrayList<>();

        User userAux = userRepository.findByEmailIgnoreCase(object.getEmail());
        if (userAux != null && !userService.currentUserLoggedIn().getId().equals(userAux.getId()) ) {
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
