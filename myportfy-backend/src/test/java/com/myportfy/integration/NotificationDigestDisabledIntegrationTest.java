package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.notification.application.NotificationEmailJob;
import com.myportfy.notification.application.NotificationEmailProperties;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

/**
 * #862: com o digest desligado por ambiente
 * (notifications.email.enabled=false), o job não envia nem marca
 * nada — a notificação vencida não lida fica intacta. Religando
 * (enabled=true sobre o mesmo pendente, como num restart com a env
 * virada), ela volta a ser elegível e é enviada. A notificação é
 * inserida direto no banco, como no teste do job (#619): a criação
 * pela API é pós-commit e não é o que esta issue muda.
 */
@TestPropertySource(properties = "notifications.email.enabled=false")
class NotificationDigestDisabledIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationEmailJob job;

    @Autowired
    private NotificationRepository notificationRepository;

    @Test
    void desligadoNaoEnviaNemMarcaEReligadoEnviaOPendente() throws Exception {
        registerConfirmAndLogin("digestdona", "digestdona@example.com");
        registerConfirmAndLogin("digestator", "digestator@example.com");

        Notification notification = new Notification();
        notification.setRecipient(userRepository.findByUsernameIgnoreCase("digestdona"));
        notification.setActor(userRepository.findByUsernameIgnoreCase("digestator"));
        notification.setType(NotificationType.FOLLOW);
        notification.setGroupKey("FOLLOW");
        notification.setActorCount(1);
        notification.setCreatedAt(Instant.now().minusSeconds(7200));
        Instant dueAt = Instant.now().minusSeconds(60);
        notification.setEmailDueAt(dueAt);
        notification = notificationRepository.saveAndFlush(notification);

        // Desligado: o job roda e não toca em nada.
        job.sendDueDigests();
        verify(emailService, never()).sendNotificationDigestItems(any(), any());
        Notification untouched =
                notificationRepository.findById(notification.getId()).orElseThrow();
        assertThat(untouched.getEmailSentAt()).isNull();
        assertThat(Duration.between(dueAt, untouched.getEmailDueAt()).abs()).isLessThan(Duration.ofSeconds(1));

        // Religado: o vencido não lido é enviado e marcado.
        when(emailService.sendNotificationDigestItems(any(), any())).thenReturn(true);
        NotificationEmailJob enabledJob = new NotificationEmailJob(
                notificationRepository, emailService, new NotificationEmailProperties(true, Duration.ofHours(1)));
        enabledJob.sendDueDigests();
        verify(emailService, times(1)).sendNotificationDigestItems(any(), any());
        assertThat(notificationRepository
                        .findById(notification.getId())
                        .orElseThrow()
                        .getEmailSentAt())
                .isNotNull();
    }
}
