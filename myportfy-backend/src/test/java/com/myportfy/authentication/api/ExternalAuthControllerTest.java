package com.myportfy.authentication.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.authentication.api.controller.ExternalAuthController;
import com.myportfy.authentication.application.AuthSessionService;
import com.myportfy.authentication.application.CompleteExternalLogin;
import com.myportfy.authentication.application.ExternalProviderCatalog;
import com.myportfy.authentication.application.ExternalRedirects;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.StartExternalLogin;
import com.myportfy.authentication.application.TokenVersionRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/**
 * Desfecho do callback OAuth (#535): o descarte do cookie pendente
 * roda em finally — inclusive quando complete(...) lança exceção
 * fora dos try internos — e o redirect só acontece depois dele
 * (#504). O header real no cliente é provado pelo teste com servidor
 * real da #504; aqui o foco é o fluxo de controle do controller.
 */
class ExternalAuthControllerTest {

    private final CompleteExternalLogin completeLogin = mock(CompleteExternalLogin.class);
    private final ExternalRedirects redirects = mock(ExternalRedirects.class);
    private final ExternalAuthController controller = new ExternalAuthController(
            mock(StartExternalLogin.class),
            completeLogin,
            mock(ExternalProviderCatalog.class),
            redirects,
            mock(AuthSessionService.class),
            mock(RefreshTokenService.class),
            mock(TokenVersionRegistry.class));

    @Test
    void excecaoNoCompleteAindaDescartaCookiePendente() {
        when(completeLogin.complete(any(), any(), any(), any())).thenThrow(new RuntimeException("falha inesperada"));
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertThatThrownBy(() ->
                        controller.callback("github", "code", "state", null, new MockHttpServletRequest(), response))
                .isInstanceOf(RuntimeException.class);

        verify(completeLogin).discardPending(response);
        assertThat(response.getRedirectedUrl()).isNull();
    }

    @Test
    void caminhoFelizDescartaAntesDoRedirect() throws Exception {
        when(completeLogin.complete(any(), any(), any(), any()))
                .thenReturn(new CompleteExternalLogin.Result(CompleteExternalLogin.Outcome.FAILED, null, null));
        when(redirects.loginWithReason("error")).thenReturn("https://front/login?external=error");
        MockHttpServletResponse response = new MockHttpServletResponse();

        controller.callback("github", "code", "state", null, new MockHttpServletRequest(), response);

        verify(completeLogin).discardPending(response);
        assertThat(response.getRedirectedUrl()).isEqualTo("https://front/login?external=error");
    }
}
