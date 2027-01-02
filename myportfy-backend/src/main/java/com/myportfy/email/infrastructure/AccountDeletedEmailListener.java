package com.myportfy.email.infrastructure;

import com.myportfy.account.domain.AccountDeletedEvent;
import com.myportfy.email.application.EmailService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reage a exclusao enviando o aviso da janela de 30 dias para voltar
 * (#763). AFTER_COMMIT: o aviso so sai com a exclusao de fato
 * persistida. Falha de envio nunca desfaz a exclusao — so registra.
 */
@Component
@Slf4j
public class AccountDeletedEmailListener {

    private final EmailService emailService;

    public AccountDeletedEmailListener(EmailService emailService) {
        this.emailService = emailService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onAccountDeleted(AccountDeletedEvent event) {
        try {
            emailService.sendAccountDeleted(event.getEmail(), event.getUsername());
        } catch (Exception e) {
            log.error("Failed to send account deleted notice to user {}", event.getUsername(), e);
        }
    }
}
