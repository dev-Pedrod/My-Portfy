package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/**
 * Edição com versão defasada (#665): o conteúdo mudou em outro
 * lugar desde que a tela abriu. 409 EDIT_CONFLICT para o front
 * recarregar a versão atual sem perder o texto digitado.
 */
public class EditConflictException extends DomainException {

    public EditConflictException() {
        super(
                HttpStatus.CONFLICT,
                "EDIT_CONFLICT",
                "Este conteúdo foi alterado em outro lugar. Recarregue para ver a versão atual.");
    }
}
