package com.myportfy.email.infrastructure;

import com.myportfy.account.domain.EmailChangeConfirmationRequestedEvent;
import com.myportfy.account.domain.EmailChangeReleaseRequestedEvent;
import com.myportfy.email.application.EmailService;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Reage aos passos da troca de e-mail (#1057) enviando o e-mail
 * da etapa: a liberação ao endereço atual (Modelo B) e a
 * confirmação ao novo. Síncrono de propósito, diferente do
 * cadastro (#1188): aqui o envio faz parte do passo — se o
 * provedor falhar, a exceção sobe e a transação do passo desfaz,
 * sem troca pendente órfã do link que a destrava.
 */
@Component
public class EmailChangeEmailListener {

    private final EmailService emailService;

    public EmailChangeEmailListener(EmailService emailService) {
        this.emailService = emailService;
    }

    @EventListener
    public void onReleaseRequested(EmailChangeReleaseRequestedEvent event) {
        emailService.sendEmailChangeRelease(event.getUser());
    }

    @EventListener
    public void onConfirmationRequested(EmailChangeConfirmationRequestedEvent event) {
        emailService.sendEmailChangeConfirmation(event.getUser());
    }
}
