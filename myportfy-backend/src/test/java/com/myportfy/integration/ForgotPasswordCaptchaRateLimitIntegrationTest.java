package com.myportfy.integration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CaptchaVerifier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Teto por IP antes do captcha na recuperação de senha (#902):
 * sem ele, spam com token lixo gerava uma chamada ao siteverify
 * por requisição, sem limite. Acima do teto, a resposta é a
 * uniforme do fluxo (200) e o provedor não é chamado; abaixo
 * dele, o fluxo legítimo segue igual (verificador chamado e
 * e-mail enviado).
 */
// Banco H2 proprio e teto curto pelo mesmo motivo do
// PublicAuthRateLimitIntegrationTest: contexto isolado, rajada
// curta e sem contaminar os demais testes de rate limit. Cada
// teste usa um IP remoto próprio porque o limitador é em memória
// e sobrevive ao rollback transacional.
@TestPropertySource(
        properties = {
            "spring.datasource.url=jdbc:h2:mem:forgotcaptchadb;DB_CLOSE_DELAY=-1",
            "rate-limit.forgot-per-ip-per-hour=3"
        })
class ForgotPasswordCaptchaRateLimitIntegrationTest extends IntegrationTestSupport {

    private static final String VALID_TOKEN = "token-valido";
    private static final String INVALID_TOKEN = "token-invalido";

    @MockitoBean
    private CaptchaVerifier captchaVerifier;

    @BeforeEach
    void stubVerifier() {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(true);
        lenient()
                .when(captchaVerifier.verify(anyString(), any()))
                .thenAnswer(invocation -> VALID_TOKEN.equals(invocation.getArgument(0)));
    }

    @Test
    void rajadaParaNoTetoSemNovasChamadasAoSiteverify() throws Exception {
        RequestPostProcessor ip = remoteIp("198.51.100.7");

        // Abaixo do teto (3/h), cada pedido com token lixo chega
        // ao provedor e é recusado pelo desafio.
        for (int i = 0; i < 3; i++) {
            forgot("spam@example.com", INVALID_TOKEN, ip)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("CAPTCHA_INVALID"));
        }
        verify(captchaVerifier, times(3)).verify(anyString(), any());

        clearInvocations(captchaVerifier);
        // Acima do teto: resposta uniforme do fluxo, sem nova
        // chamada ao siteverify e sem disparo de e-mail.
        forgot("spam@example.com", INVALID_TOKEN, ip).andExpect(status().isOk());
        forgot("spam@example.com", INVALID_TOKEN, ip).andExpect(status().isOk());
        verify(captchaVerifier, never()).verify(anyString(), any());
        verify(emailService, never()).sendResetPassword(any(User.class));
    }

    @Test
    void fluxoLegitimoAbaixoDoTetoChamaVerificadorEEnviaEmail() throws Exception {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(false);
        registerUser("forgot-teto-ok", "forgot-teto-ok@example.com");
        lenient().when(captchaVerifier.isEnabled()).thenReturn(true);
        clearInvocations(emailService);

        forgot("forgot-teto-ok@example.com", VALID_TOKEN, remoteIp("198.51.100.9"))
                .andExpect(status().isOk());

        verify(captchaVerifier).verify(VALID_TOKEN, "198.51.100.9");
        verify(emailService).sendResetPassword(any(User.class));
    }

    private ResultActions forgot(String email, String token, RequestPostProcessor ip) throws Exception {
        return mockMvc.perform(post("/auth/forgot-password")
                .param("email", email)
                .param("turnstileToken", token)
                .with(ip));
    }

    private static RequestPostProcessor remoteIp(String ip) {
        return request -> {
            request.setRemoteAddr(ip);
            return request;
        };
    }
}
