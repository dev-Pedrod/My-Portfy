package com.myportfy.integration;

import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.authentication.application.CaptchaVerifier;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * Fonte única do desafio anti-robô (#905): {@code GET /auth/config}
 * expõe às telas de entrada se o servidor exige o desafio, e o
 * estado exposto acompanha a presença da secret no ambiente (a
 * porta do provedor dublada) — nunca o contrário. Sem isso, back e
 * front ligavam o Turnstile cada um pela sua chave e a
 * dessincronia virava beco sem saída nos formulários.
 */
class AuthConfigIntegrationTest extends IntegrationTestSupport {

    @MockitoBean
    private CaptchaVerifier captchaVerifier;

    @Test
    void configExpoeDesafioExigidoQuandoOServidorTemASecret() throws Exception {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(true);

        mockMvc.perform(get("/auth/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.captchaRequired").value(true))
                .andExpect(jsonPath("$.captchaTestWidget").value(false));
    }

    @Test
    void configExpoeDesafioDesligadoQuandoOServidorNaoTemASecret() throws Exception {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(false);

        mockMvc.perform(get("/auth/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.captchaRequired").value(false))
                .andExpect(jsonPath("$.captchaTestWidget").value(false));
    }

    @Test
    void configExpoeWidgetDeTesteQuandoOServidorAnunciaOModo() throws Exception {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(true);
        lenient().when(captchaVerifier.isTestWidgetActive()).thenReturn(true);

        mockMvc.perform(get("/auth/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.captchaRequired").value(true))
                .andExpect(jsonPath("$.captchaTestWidget").value(true));
    }

    @Test
    void configNaoExpoeWidgetDeTesteSemDesafioLigado() throws Exception {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(false);
        lenient().when(captchaVerifier.isTestWidgetActive()).thenReturn(true);

        mockMvc.perform(get("/auth/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.captchaRequired").value(false))
                .andExpect(jsonPath("$.captchaTestWidget").value(false));
    }
}
