package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.transaction.TestTransaction;

/**
 * #862: o listener carimba o email_due_at com o atraso configurado
 * (notifications.email.delay), não mais com os 3600s fixos. Com
 * delay=15m, o vencimento cai ~15 min após a criação — longe da 1h
 * antiga.
 */
@TestPropertySource(properties = "notifications.email.delay=15m")
class NotificationDigestDelayIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationRepository notificationRepository;

    @Test
    void listenerCarimbaVencimentoComODelayConfigurado() throws Exception {
        registerConfirmAndLogin("delaydona", "delaydona@example.com");
        var actor = registerConfirmAndLogin("delayator", "delayator@example.com");

        followViaBatch(actor, "delaydona", true);

        // Listener é AFTER_COMMIT: commita a tx do teste para ele
        // disparar de verdade e limpa tudo depois (padrão da
        // FollowFeedIntegrationTest).
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            var notifications = notificationRepository.findAll().stream()
                    .filter(n -> n.getType() == NotificationType.FOLLOW)
                    .toList();
            assertThat(notifications).hasSize(1);
            Notification notification = notifications.get(0);
            Duration stamped = Duration.between(notification.getCreatedAt(), notification.getEmailDueAt());
            assertThat(stamped).isBetween(Duration.ofMinutes(14), Duration.ofMinutes(16));
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from user_follow").executeUpdate();
            entityManager.createNativeQuery("delete from _confirmation_token").executeUpdate();
            entityManager.createNativeQuery("delete from _user_roles").executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user where username in ('delaydona','delayator')")
                    .executeUpdate();
            // A limpeza também commita, senão o rollback do fim do
            // teste restaura os dados commitados acima.
            TestTransaction.flagForCommit();
            TestTransaction.end();
            TestTransaction.start();
        }
    }
}
