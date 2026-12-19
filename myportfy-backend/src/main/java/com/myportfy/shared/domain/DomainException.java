package com.myportfy.shared.domain;
import com.myportfy.shared.api.ControllerExceptionHandler;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Base das exceções de domínio: cada uma carrega o status HTTP e um
 * código estável para o front distinguir o erro sem depender da
 * mensagem. O {@code ControllerExceptionHandler} traduz qualquer
 * subclasse num único método — exceção nova não exige handler novo.
 */
@Getter
public abstract class DomainException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    protected DomainException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}
