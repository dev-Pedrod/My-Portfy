package com.myportfy.platform.api.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * URL opcional: nula/vazia é válida (campo não preenchido); quando
 * preenchida, precisa ser uma URL absoluta http:// ou https:// com host.
 * Rejeita esquemas perigosos como javascript:, data: e vbscript:.
 */
@Documented
@Constraint(validatedBy = HttpUrlValidator.class)
@Target({ElementType.FIELD, ElementType.METHOD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface HttpUrl {
    String message() default "Informe uma URL válida começando com http:// ou https://.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
