package com.myportfy.account.application;

import com.myportfy.shared.domain.DomainException;
import org.springframework.http.HttpStatus;

/**
 * Username sugerido fora da régua na gravação do cadastro externo
 * (#963). A geração de sugestão já entrega candidato válido, então
 * esta recusa é defesa na borda: se disparar, é defeito do servidor
 * — nunca um username inválido ou reservado é gravado.
 */
public class ExternalRegistrationException extends DomainException {

    public ExternalRegistrationException(String message) {
        super(HttpStatus.INTERNAL_SERVER_ERROR, "EXTERNAL_REGISTRATION_INVALID_USERNAME", message);
    }
}
