package com.myportfy.shared.api;
import com.myportfy.shared.api.ControllerExceptionHandler;

import com.myportfy.shared.domain.EmailNotConfirmedException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.transaction.CannotCreateTransactionException;

import static org.assertj.core.api.Assertions.assertThat;

class ControllerExceptionHandlerTest {

    private final ControllerExceptionHandler handler = new ControllerExceptionHandler();
    private final MockHttpServletRequest request = new MockHttpServletRequest("GET", "/posts/1");

    @Test
    void excecaoDeDominioCarregaStatusECodigo() {
        var response = handler.domain(new ObjectNotFoundException("sumiu"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getCode()).isEqualTo("NOT_FOUND");
        assertThat(response.getBody().getMessage()).isEqualTo("sumiu");
        assertThat(response.getBody().getPath()).isEqualTo("/posts/1");
    }

    @Test
    void emailNaoConfirmadoMantemCodigoEstavel() {
        var response = handler.domain(new EmailNotConfirmedException("confirme"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(response.getBody().getCode()).isEqualTo("EMAIL_NOT_CONFIRMED");
    }

    @Test
    void autorizacaoNegadaDoPreAuthorizeRetorna403Padrao() {
        var response = handler.accessDenied(
                new AuthorizationDeniedException("Access Denied"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getStatusCode()).isEqualTo(403);
        assertThat(response.getBody().getCode()).isEqualTo("FORBIDDEN");
        assertThat(response.getBody().getMessage())
                .isEqualTo("Você não tem permissão para realizar esta ação.");
        assertThat(response.getBody().getPath()).isEqualTo("/posts/1");
    }

    @Test
    void poolEsgotadoRetorna503RapidoComRetryAfter() {
        var response = handler.databaseUnavailable(
                new CannotCreateTransactionException("pool exhausted"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getHeaders().getFirst("Retry-After")).isEqualTo("5");
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getCode()).isEqualTo("DATABASE_UNAVAILABLE");
    }

    @Test
    void accessDeniedGenericoRetorna403Padrao() {
        var response = handler.accessDenied(
                new AccessDeniedException("Access Denied"), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getCode()).isEqualTo("FORBIDDEN");
    }
}
