package com.myportfy.media.application;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

import com.myportfy.identity.application.ConfirmationTokenService;
import com.myportfy.identity.application.UserService;
import com.myportfy.identity.domain.User;
import com.myportfy.media.infrastructure.EmailRepository;
import com.myportfy.media.infrastructure.email.EmailMessage;
import com.myportfy.media.infrastructure.email.EmailProvider;
import com.myportfy.shared.infrastructure.config.AppProperties;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

/**
 * Confirmacao de conta nao tem lock global: dois cadastros
 * concorrentes entram no provedor ao mesmo tempo em vez de um
 * esperar a chamada de rede do outro.
 */
class EmailConfirmationConcurrencyTest {

    @Test
    void confirmacoesConcorrentesNaoSeSerializam() throws Exception {
        CountDownLatch bothInsideProvider = new CountDownLatch(2);
        EmailProvider slow = new EmailProvider() {
            public String name() {
                return "slow";
            }

            public int priority() {
                return 10;
            }

            public boolean isConfigured() {
                return true;
            }

            public boolean canDeliverToAnyRecipient() {
                return true;
            }

            public void send(EmailMessage message) throws Exception {
                bothInsideProvider.countDown();
                // So sai quando o outro envio tambem entrou: com lock
                // global isto estouraria o prazo.
                if (!bothInsideProvider.await(5, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("envios serializados");
                }
            }
        };
        EmailService service = new EmailService(
                mock(EmailRepository.class),
                mock(UserService.class),
                mock(ConfirmationTokenService.class),
                List.of(slow),
                new AppProperties("http://localhost:3000"),
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                io.micrometer.tracing.Tracer.NOOP);

        User a = new User();
        a.setUsername("a");
        a.setEmail("a@example.com");
        User b = new User();
        b.setUsername("b");
        b.setEmail("b@example.com");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<?> first = pool.submit(() -> service.sendAccountConfirmation(a));
            Future<?> second = pool.submit(() -> service.sendAccountConfirmation(b));
            first.get(10, TimeUnit.SECONDS);
            second.get(10, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
        assertTrue(bothInsideProvider.getCount() == 0);
    }
}
