package com.myportfy.shared.api.controller;

import static java.time.LocalDateTime.now;
import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR;
import static org.springframework.http.HttpStatus.METHOD_NOT_ALLOWED;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE;
import static org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY;

import com.myportfy.shared.api.response.ErrorResponse;
import com.myportfy.shared.api.response.ValidationError;
import com.myportfy.shared.domain.DomainException;
import jakarta.servlet.http.HttpServletRequest;
import java.sql.SQLException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import software.amazon.awssdk.awscore.exception.AwsServiceException;
import software.amazon.awssdk.core.exception.SdkClientException;

/**
 * Tradução única de erros para o corpo padronizado {@link ErrorResponse}.
 * Exceções de domínio carregam status/código próprios
 * ({@link DomainException}), então um erro novo não exige método novo
 * aqui — só a subclasse com seu status e código estáveis.
 */
@ControllerAdvice
@Slf4j
public class ControllerExceptionHandler {

    @ExceptionHandler(DomainException.class)
    public ResponseEntity<ErrorResponse> domain(DomainException e, HttpServletRequest request) {
        ResponseEntity<ErrorResponse> response = build(e.getStatus(), e.getCode(), e.getMessage(), request);
        if (e.getRetryAfterSeconds() > 0) {
            return ResponseEntity.status(response.getStatusCode())
                    .header("Retry-After", String.valueOf(e.getRetryAfterSeconds()))
                    .body(response.getBody());
        }
        return response;
    }

    /**
     * Corrida que só aparece no flush do {@code @Version} (#665):
     * outra transação gravou a entidade entre a leitura e a escrita
     * desta. É o mesmo conflito da checagem explícita das edições —
     * 409 EDIT_CONFLICT, sem stack trace (erro esperado do cliente).
     */
    @ExceptionHandler({
        org.springframework.orm.ObjectOptimisticLockingFailureException.class,
        jakarta.persistence.OptimisticLockException.class
    })
    public ResponseEntity<ErrorResponse> optimisticLock(RuntimeException e, HttpServletRequest request) {
        log.warn("Optimistic lock conflict on {} {}", request.getMethod(), request.getRequestURI());
        return build(
                CONFLICT,
                "EDIT_CONFLICT",
                "Este conteúdo foi alterado em outro lugar. Recarregue para ver a versão atual.",
                request);
    }

    /**
     * Negação de autorização do {@code @PreAuthorize} (ex.: usuário comum
     * em endpoint de ADMIN) é erro esperado do cliente: 403 no formato
     * padrão, com warn sem stack trace — não 500 no handler genérico.
     */
    @ExceptionHandler({AuthorizationDeniedException.class, AccessDeniedException.class})
    public ResponseEntity<ErrorResponse> accessDenied(AccessDeniedException e, HttpServletRequest request) {
        log.warn("Access denied on {} {}", request.getMethod(), request.getRequestURI());
        return build(FORBIDDEN, "FORBIDDEN", "Você não tem permissão para realizar esta ação.", request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> validation(MethodArgumentNotValidException e, HttpServletRequest request) {
        ValidationError validationError = ValidationError.builder()
                .timeStamp(now())
                .status(UNPROCESSABLE_ENTITY)
                .statusCode(UNPROCESSABLE_ENTITY.value())
                .message("Erro de validação.")
                .path(request.getRequestURI())
                .build();
        for (FieldError x : e.getBindingResult().getFieldErrors()) {
            validationError.addError(x.getField(), x.getDefaultMessage());
        }
        return ResponseEntity.status(UNPROCESSABLE_ENTITY).body(validationError);
    }

    @ExceptionHandler({AwsServiceException.class, SdkClientException.class})
    public ResponseEntity<ErrorResponse> awsSdk(RuntimeException e, HttpServletRequest request) {
        log.error("AWS SDK error on {}", request.getRequestURI(), e);
        return build(BAD_GATEWAY, "FILE_SERVICE_UNAVAILABLE", "Erro ao acessar o serviço de arquivos.", request);
    }

    // Data integrity violation for disabled user fields
    @ExceptionHandler(SQLException.class)
    public ResponseEntity<ErrorResponse> sqlException(SQLException e, HttpServletRequest request) {
        String message = e.getMessage();
        String violationMessage = "Unique index or primary key violation";
        if (message.contains("PUBLIC._USER(USERNAME)") && message.contains(violationMessage)) {
            message = "Este username já esta em uso";
        } else if (message.contains("PUBLIC._USER(EMAIL)") && message.contains(violationMessage)) {
            message = "Este e-mail já esta em uso";
        } else {
            log.error("Unexpected SQL error on {}", request.getRequestURI(), e);
            message = "Hmm... não esperávamos por este erro";
        }
        return build(CONFLICT, "DATA_INTEGRITY", message, request);
    }

    /**
     * Rota inexistente (ex.: endpoint legado removido) e método não
     * suportado são erro do cliente: sem estes handlers, o genérico
     * abaixo transformava os dois em 500.
     */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> notFound(NoResourceFoundException e, HttpServletRequest request) {
        return build(NOT_FOUND, "NOT_FOUND", "Recurso não encontrado.", request);
    }

    /**
     * Id/parâmetro numérico mal formado (ex.: /users/abc, rota legada
     * removida que casa com /{id}) é recurso não encontrado, não erro
     * interno: sem este handler, a falha de conversão caía no genérico
     * e virava 500, poluindo métricas e alertas de 5xx.
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> typeMismatch(
            MethodArgumentTypeMismatchException e, HttpServletRequest request) {
        return build(NOT_FOUND, "NOT_FOUND", "Recurso não encontrado.", request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> methodNotAllowed(
            HttpRequestMethodNotSupportedException e, HttpServletRequest request) {
        return build(METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "Método não permitido para este recurso.", request);
    }

    /**
     * Pool esgotado/banco inacessível: 503 rápido com Retry-After em
     * vez de enfileirar atrás do Hikari ou virar 500 genérico.
     */
    @ExceptionHandler({CannotCreateTransactionException.class, DataAccessResourceFailureException.class})
    public ResponseEntity<ErrorResponse> databaseUnavailable(RuntimeException e, HttpServletRequest request) {
        log.warn("Database unavailable on {} {}: {}", request.getMethod(), request.getRequestURI(), e.getMessage());
        ResponseEntity<ErrorResponse> response = build(
                SERVICE_UNAVAILABLE,
                "DATABASE_UNAVAILABLE",
                "Serviço temporariamente indisponível. Tente novamente em instantes.",
                request);
        return ResponseEntity.status(response.getStatusCode())
                .header("Retry-After", "5")
                .body(response.getBody());
    }

    /** Último recurso: mesmo formato, sem vazar detalhe interno. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> unexpected(Exception e, HttpServletRequest request) {
        log.error("Unexpected error on {}", request.getRequestURI(), e);
        return build(INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Hmm... não esperávamos por este erro", request);
    }

    private ResponseEntity<ErrorResponse> build(
            HttpStatus status, String code, String message, HttpServletRequest request) {
        return ResponseEntity.status(status)
                .body(ErrorResponse.builder()
                        .timeStamp(now())
                        .status(status)
                        .statusCode(status.value())
                        .code(code)
                        .message(message)
                        .path(request.getRequestURI())
                        .build());
    }
}
