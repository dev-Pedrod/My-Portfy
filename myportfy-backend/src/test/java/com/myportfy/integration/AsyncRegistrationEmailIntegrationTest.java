package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.ConfirmationTokenRepository;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.email.infrastructure.EmailMessage;
import com.myportfy.email.infrastructure.EmailProvider;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Regressão da #1188: o envio do e-mail de confirmação é assíncrono
 * e a resposta do cadastro nunca espera o provedor. Diferente dos
 * demais testes de integração, aqui o EmailService é o bean real:
 * quem entrega é um provedor de teste lento (ou falho), e o relógio
 * prova os dois sentidos — sem a correção, a resposta só volta
 * depois da demora do provedor e este teste falha no tempo.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AsyncRegistrationEmailIntegrationTest {

    private static final long PROVIDER_DELAY_MS = 8_000;
    private static final String PASSWORD = "Senha@123";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ConfirmationTokenRepository confirmationTokenRepository;

    @TestConfiguration
    static class SlowProviderConfig {

        @Bean
        SlowEmailProvider slowEmailProvider() {
            return new SlowEmailProvider();
        }
    }

    /** Provedor único configurado do contexto: dorme (ou falha) no envio e registra quando termina. */
    static class SlowEmailProvider implements EmailProvider {

        static final AtomicInteger invocations = new AtomicInteger();
        static final AtomicLong lastSendCompletedAtNanos = new AtomicLong();
        static volatile boolean failOnSend = false;

        static void reset() {
            invocations.set(0);
            lastSendCompletedAtNanos.set(0);
            failOnSend = false;
        }

        @Override
        public String name() {
            return "slow-test";
        }

        @Override
        public int priority() {
            return 1;
        }

        @Override
        public boolean isConfigured() {
            return true;
        }

        @Override
        public boolean canDeliverToAnyRecipient() {
            return true;
        }

        @Override
        public void send(EmailMessage message) throws Exception {
            invocations.incrementAndGet();
            if (failOnSend) {
                throw new IllegalStateException("provedor fora do ar");
            }
            Thread.sleep(PROVIDER_DELAY_MS);
            lastSendCompletedAtNanos.set(System.nanoTime());
        }
    }

    @BeforeEach
    void resetProvider() {
        SlowEmailProvider.reset();
    }

    @Test
    void cadastroNaoEsperaProvedorLentoEEnvioAconteceDepois() throws Exception {
        long startedAt = System.nanoTime();
        try {
            mockMvc.perform(post("/users")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("lenta", "lenta@example.com")))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.emailConfirmationSent").value(true));
            long responseAt = System.nanoTime();

            long elapsedMs = (responseAt - startedAt) / 1_000_000;
            assertThat(elapsedMs)
                    .as("a resposta do cadastro não pode esperar os %d ms do provedor", PROVIDER_DELAY_MS)
                    .isLessThan(PROVIDER_DELAY_MS / 2);

            awaitSendCompletion();
            assertThat(SlowEmailProvider.lastSendCompletedAtNanos.get())
                    .as("o envio acontece depois da resposta")
                    .isGreaterThan(responseAt);
        } finally {
            deleteUser("lenta");
        }
    }

    @Test
    void falhaDoProvedorDepoisDoDespachoNaoMudaRespostaDoCadastro() throws Exception {
        SlowEmailProvider.failOnSend = true;
        try {
            mockMvc.perform(post("/users")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body("falha", "falha@example.com")))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.emailConfirmationSent").value(true));

            awaitProviderInvocation();
            assertThat(userRepository.findByUsernameIgnoreCase("falha")).isNotNull();
        } finally {
            deleteUser("falha");
        }
    }

    private void awaitSendCompletion() throws InterruptedException {
        long deadline = System.nanoTime() + 20_000_000_000L;
        while (SlowEmailProvider.lastSendCompletedAtNanos.get() == 0 && System.nanoTime() < deadline) {
            Thread.sleep(100);
        }
        assertThat(SlowEmailProvider.lastSendCompletedAtNanos.get())
                .as("o envio assíncrono precisa acontecer")
                .isNotZero();
    }

    private void awaitProviderInvocation() throws InterruptedException {
        long deadline = System.nanoTime() + 15_000_000_000L;
        while (SlowEmailProvider.invocations.get() == 0 && System.nanoTime() < deadline) {
            Thread.sleep(100);
        }
        assertThat(SlowEmailProvider.invocations.get())
                .as("o provedor precisa ser chamado")
                .isPositive();
    }

    private String body(String username, String email) {
        return """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """
                .formatted(email, username, PASSWORD, PASSWORD);
    }

    private void deleteUser(String username) {
        User saved = userRepository.findByUsernameIgnoreCase(username);
        if (saved != null) {
            // O envio assíncrono cria o token de confirmação de verdade:
            // ele referencia o usuário e precisa sair antes dele.
            confirmationTokenRepository.findAll().forEach(token -> {
                if (token.getUser() != null
                        && saved.getId().equals(token.getUser().getId())) {
                    confirmationTokenRepository.delete(token);
                }
            });
            userRepository.delete(saved);
        }
    }
}
