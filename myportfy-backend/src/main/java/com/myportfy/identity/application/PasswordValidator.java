package com.myportfy.identity.application;

import com.myportfy.identity.api.Password;
import com.myportfy.identity.api.PasswordDto;
import com.myportfy.shared.api.FieldMessage;
import com.myportfy.shared.domain.InvalidPasswordException;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class PasswordValidator implements ConstraintValidator<Password, PasswordDto> {

    public static Boolean validatePassword(String password) {
        Pattern pattern = Pattern.compile("^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=\\S+$).{8,32}$");
        Matcher matcher = pattern.matcher(password);
        return matcher.find();
    }

    public static void validatePasswordUpdate(PasswordDto passwordUpdate) {
        if (!validatePassword(passwordUpdate.getPassword())) {
            throw new InvalidPasswordException("A senha deve conter letras maiúsculas, minúsculas e números.");
        } else if (!passwordUpdate.getConfirmPassword().equals(passwordUpdate.getPassword())) {
            throw new InvalidPasswordException("As senhas devem ser iguais.");
        }
    }

    @Override
    public void initialize(Password constraintAnnotation) {
        ConstraintValidator.super.initialize(constraintAnnotation);
    }

    @Override
    public boolean isValid(PasswordDto value, ConstraintValidatorContext context) {
        List<FieldMessage> fieldMessages = new ArrayList<>();
        try {
            validatePasswordUpdate(value);
        } catch (Exception e) {
            fieldMessages.add(new FieldMessage("password", e.getMessage()));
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
