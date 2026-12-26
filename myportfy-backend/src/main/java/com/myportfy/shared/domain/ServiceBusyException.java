package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/**
 * Bulkhead cheio (ex.: hashes de senha simultâneos no teto): o pedido
 * é recusado na hora com 503 + Retry-After em vez de enfileirar e
 * segurar thread/CPU da instância.
 */
public class ServiceBusyException extends DomainException {

    public ServiceBusyException() {
        super(
                HttpStatus.SERVICE_UNAVAILABLE,
                "SERVICE_BUSY",
                "Muitas operações simultâneas. Tente novamente em instantes.",
                2);
    }
}
