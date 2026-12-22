package com.myportfy.media.infrastructure.email;

import com.myportfy.identity.domain.UserRegisteredEvent;
import com.myportfy.media.application.EmailService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Reage ao cadastro enviando o e-mail de confirmação. Falha de envio
 * nunca desfaz o cadastro (usuário já salvo): só marca o evento como
 * não enviado, e a API avisa o front em vez de prometer o e-mail.
 */
@Component
@Slf4j
public class UserRegisteredEmailListener {

    private final EmailService emailService;

    public UserRegisteredEmailListener(EmailService emailService) {
        this.emailService = emailService;
    }

    @EventListener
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
                    "Failed to send confirmation email to {} (user already saved)",
                    event.getUser().getEmail(),
                    e);
            event.markConfirmationEmailSent(false);
        }
    }
}
