package com.myportfy.engagement.application;

import com.myportfy.account.domain.AccountDeletedEvent;
import com.myportfy.account.domain.AccountReactivatedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Reversão do engajamento da conta neste módulo (#833): ao
 * desativar, o {@code reaction_count} dos comentários perde as
 * reações da conta; ao reativar dentro da janela, repõe.
 *
 * <p>É listener de evento de domínio — a fronteira aprovada entre
 * módulos — e não chamada direta da conta: {@code account ->
 * engagement} fecharia um ciclo novo entre módulos fora da
 * quarentena do {@code ArchitectureBoundaryTest}. Listener comum
 * (síncrono, sem fase): roda dentro da transação da
 * desativação/reativação, junto da reversão — diferente do aviso
 * por e-mail, que é AFTER_COMMIT porque e-mail não desfaz.</p>
 */
@Component
public class AccountEngagementListener {

    private final EngagementRetention retention;

    public AccountEngagementListener(EngagementRetention retention) {
        this.retention = retention;
    }

    @EventListener
    public void onAccountDeleted(AccountDeletedEvent event) {
        retention.reverseCommentReactionCounts(event.getUserId());
    }

    @EventListener
    public void onAccountReactivated(AccountReactivatedEvent event) {
        retention.restoreCommentReactionCounts(event.getUserId());
    }
}
