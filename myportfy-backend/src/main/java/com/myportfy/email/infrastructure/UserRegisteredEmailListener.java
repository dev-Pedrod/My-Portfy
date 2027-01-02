package com.myportfy.email.infrastructure;

import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.email.application.EmailService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reage ao cadastro despachando o e-mail de confirmação. O envio em
 * si é assíncrono (#1188): o {@code EmailService} roda no pool de
 * tarefas e a resposta do cadastro nunca espera a chamada HTTP ao
 * provedor. Falha do provedor depois do despacho nunca desfaz o
 * cadastro (usuário já salvo) nem marca erro no fluxo: só aparece
 * em log, e o usuário tem o caminho de reenvio.
 *
 * <p>O que a resposta pode afirmar sem esperar o envio é a
 * capacidade do provedor, conferida localmente, sem rede: o evento
 * marca {@code confirmationEmailSent} quando o envio foi despachado
 * para um provedor que entrega a qualquer destinatário. Sem essa
 * capacidade (ou se o próprio despacho falhar), marca falso e a API
 * avisa o front em vez de prometer o e-mail.
 *
 * <p>AFTER_COMMIT: quem publica dentro de uma transação (cadastro
 * social, cuja resolução roda em TransactionTemplate) só despacha o
 * envio depois do commit, sem segurar conexão JDBC durante o envio
 * e sem confirmar conta que sofreu rollback. Sem transação ativa
 * (cadastro por senha, deliberadamente sem @Transactional), o
 * fallback despacha na hora e o chamador lê o resultado no evento.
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
                    "Failed to dispatch confirmation email to user {} (user already saved)",
                    event.getUser().getUsername(),
                    e);
            event.markConfirmationEmailSent(false);
        }
    }
}
