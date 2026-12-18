package com.myportfy.controllers.exceptions;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.experimental.SuperBuilder;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

@Data
@SuperBuilder
@AllArgsConstructor
@JsonInclude(NON_NULL)
public class Response {

    private LocalDateTime timeStamp;
    private HttpStatus status;
    private int statusCode;
    /**
     * Código estável e legível por máquina (ex.: EMAIL_NOT_CONFIRMED),
     * presente só nos erros que o front precisa distinguir sem depender
     * do texto da mensagem. Omitido (NON_NULL) nos demais erros.
     */
    private String code;
    private String message;
    private String path;
}
