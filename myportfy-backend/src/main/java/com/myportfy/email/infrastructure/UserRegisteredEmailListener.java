package com.myportfy.email.infrastructure;

import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.email.application.EmailService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reage ao cadastro enviando o e-mail de confirmação. Falha de envio
 * nunca desfaz o cadastro (usuário já salvo): só marca o evento como
 * não enviado, e a API avisa o front em vez de prometer o e-mail.
 *
 * <p>AFTER_COMMIT: quem publica dentro de uma transação (cadastro
 * social, cuja resolução roda em TransactionTemplate) só dispara o
 * envio — chamada HTTP ao provedor — depois do commit, sem segurar
 * conexão JDBC durante o envio e sem confirmar conta que sofreu
 * rollback. Sem transação ativa (cadastro por senha, deliberadamente
 * sem @Transactional), o fallback executa na hora, síncrono, e o
 * chamador continua lendo o resultado no evento.
 */
@Component
@Slf4j
public class UserRegisteredEmailListener {

    private final EmailService emailService;

    public UserRegisteredEmailListener(EmailService emailService) {
        this.emailService = emailService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onUserRegistered(UserRegisteredEvent event) {
        try {
            emailService.sendAccountConfirmation(event.getUser());
            boolean canDeliver = emailService.canDeliverToAnyRecipient();
            if (!canDeliver) {
                log.warn(
                        "Confirmation email for {} may not be delivered: "
                                + "provider cannot deliver to any recipient "
                                + "(test sender or not configured)",
                        event.getUser().getUsername());
            }
            event.markConfirmationEmailSent(canDeliver);
        } catch (Exception e) {
            log.error(
                    "Failed to send confirmation email to user {} (user already saved)",
                    event.getUser().getUsername(),
                    e);
            event.markConfirmationEmailSent(false);
        }
    }
}
