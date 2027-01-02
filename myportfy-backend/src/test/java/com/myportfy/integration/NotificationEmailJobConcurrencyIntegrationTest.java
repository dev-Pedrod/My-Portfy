package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.account.domain.User;
import com.myportfy.notification.application.NotificationEmailJob;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Digest de notificações (#1222): duas execuções sobrepostas do job
 * disputam o mesmo lote e só uma envia. Sem o claim atômico antes do
 * envio, as duas selecionavam as mesmas linhas e o mesmo resumo
 * saía duplicado. Fora de transação de teste de propósito: cada
 * thread precisa enxergar o commit da outra.
 */
class NotificationEmailJobConcurrencyIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationEmailJob job;

    @Autowired
    private NotificationRepository notificationRepository;

    private User createConfirmedUser(String username) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode("senha-teste-123"));
        user.setIsEmailEnabled(true);
        return userRepository.saveAndFlush(user);
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void execucoesSobrepostasEnviamUmDigestSo() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User recipient = createConfirmedUser("digest-dona-" + suffix);
        User actor = createConfirmedUser("digest-ator-" + suffix);
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setActor(actor);
        notification.setType(NotificationType.FOLLOW);
        notification.setGroupKey("FOLLOW");
        notification.setActorCount(1);
        notification.setCreatedAt(Instant.now().minusSeconds(7200));
        notification.setEmailDueAt(Instant.now().minusSeconds(60));
        notification = notificationRepository.saveAndFlush(notification);
        try {
            AtomicInteger sends = new AtomicInteger();
            when(emailService.sendNotificationDigestItems(any(), any())).thenAnswer(invocation -> {
                sends.incrementAndGet();
                Thread.sleep(300);
                return true;
            });

            ExecutorService pool = Executors.newFixedThreadPool(2);
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch go = new CountDownLatch(1);
            try {
                Future<?> first = pool.submit(() -> {
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    job.sendDueDigests();
                    return null;
                });
                Future<?> second = pool.submit(() -> {
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    job.sendDueDigests();
                    return null;
                });
                assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
                go.countDown();
                first.get(60, TimeUnit.SECONDS);
                second.get(60, TimeUnit.SECONDS);
            } finally {
                pool.shutdownNow();
            }

            verify(emailService, times(1)).sendNotificationDigestItems(any(), any());
            assertThat(sends.get()).isEqualTo(1);
            Notification sent =
                    notificationRepository.findById(notification.getId()).orElseThrow();
            assertThat(sent.getEmailSentAt()).isNotNull();
        } finally {
            notificationRepository.deleteById(notification.getId());
            userRepository.deleteById(recipient.getId());
            userRepository.deleteById(actor.getId());
        }
    }
}
