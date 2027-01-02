package com.myportfy.shared.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.experimental.SuperBuilder;

/**
 * Corpo de erro enxuto: o front lê só {@code code}, {@code message} e,
 * na validação, {@code errors} (subclasse). Timestamp, status e path
 * eram devolvidos sem consumidor e saíram (#617).
 */
@Data
@SuperBuilder
@AllArgsConstructor
@JsonInclude(NON_NULL)
public class ErrorResponse {

    /**
     * Código estável e legível por máquina (ex.: EMAIL_NOT_CONFIRMED),
     * presente só nos erros que o front precisa distinguir sem depender
     * do texto da mensagem. Omitido (NON_NULL) nos demais erros.
     */
    private String code;

    private String message;
}
