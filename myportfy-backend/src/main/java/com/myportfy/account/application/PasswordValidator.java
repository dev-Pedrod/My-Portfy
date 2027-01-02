package com.myportfy.account.application;

import com.myportfy.account.api.request.Password;
import com.myportfy.account.api.request.PasswordRequest;
import com.myportfy.shared.api.response.FieldMessage;
import com.myportfy.shared.domain.InvalidPasswordException;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class PasswordValidator implements ConstraintValidator<Password, PasswordRequest> {

    public static Boolean validatePassword(String password) {
        // Maiúscula, minúscula, número e caractere especial (qualquer
        // caractere que não seja letra, número ou espaço); espaços
        // proibidos e tamanho de 8 a 32 (#587).
        Pattern pattern = Pattern.compile("^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[^\\p{L}\\p{N}\\s])(?=\\S+$).{8,32}$");
        Matcher matcher = pattern.matcher(password);
        return matcher.find();
    }

    public static void validatePasswordUpdate(PasswordRequest passwordUpdate) {
        if (!validatePassword(passwordUpdate.getPassword())) {
            throw new InvalidPasswordException(
                    "A senha deve conter letras maiúsculas, minúsculas, números e caracteres especiais.");
        } else if (!passwordUpdate.getConfirmPassword().equals(passwordUpdate.getPassword())) {
            throw new InvalidPasswordException("As senhas devem ser iguais.");
        }
    }

    @Override
    public void initialize(Password constraintAnnotation) {
        ConstraintValidator.super.initialize(constraintAnnotation);
    }

    @Override
    public boolean isValid(PasswordRequest value, ConstraintValidatorContext context) {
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
