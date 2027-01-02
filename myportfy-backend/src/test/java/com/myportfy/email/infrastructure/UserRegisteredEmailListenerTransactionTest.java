package com.myportfy.email.infrastructure;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.myportfy.account.domain.User;
import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.email.application.EmailService;
import com.myportfy.media.application.ImageStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Fronteira transacional do e-mail de confirmação (rodada 2, P1): o
 * cadastro social publica UserRegisteredEvent dentro da transação do
 * callback; o envio (HTTP ao provedor) só pode acontecer depois do
 * commit — nunca segurando a conexão, nunca confirmando conta que
 * sofreu rollback. Sem transação (cadastro por senha), o despacho
 * segue imediato (o envio em si roda no pool assíncrono, #1188;
 * aqui o EmailService é mock e a verificação é sobre a chamada).
 * Sem @Transactional na classe: o teste controla
 * as transações de verdade via TransactionTemplate.
 */
@SpringBootTest
@ActiveProfiles("test")
class UserRegisteredEmailListenerTransactionTest {

    @MockitoBean
    private EmailService emailService;

    @MockitoBean
    private ImageStorageService imageStorageService;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private UserRegisteredEvent event() {
        User user = new User();
        user.setUsername("social-user");
        user.setFullName("Social User");
        user.setEmail("social@example.com");
        return new UserRegisteredEvent(user);
    }

    // Regressão da #532 — coberto por este teste (auditoria #734).
    @Test
    void publicacaoDentroDeTransacaoSoEnviaAposCommit() {
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.executeWithoutResult(status -> {
            eventPublisher.publishEvent(event());
            verify(emailService, never()).sendAccountConfirmation(any());
        });
        verify(emailService, times(1)).sendAccountConfirmation(any());
    }

    @Test
    void rollbackNaoEnviaEmail() {
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.executeWithoutResult(status -> {
            eventPublisher.publishEvent(event());
            status.setRollbackOnly();
        });
        verify(emailService, never()).sendAccountConfirmation(any());
    }

    @Test
    void semTransacaoEnviaNaHora() {
        eventPublisher.publishEvent(event());
        verify(emailService, times(1)).sendAccountConfirmation(any());
    }
}
