package com.medisync.exception;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;

import java.time.Instant;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
    }

    private void assertResponse(
            ResponseEntity<Map<String, Object>> response,
            HttpStatus expectedStatus,
            String expectedMessage
    ) {
        assertThat(response.getStatusCode()).isEqualTo(expectedStatus);

        Map<String, Object> body = response.getBody();

        assertThat(body).isNotNull();
        assertThat(body.get("status")).isEqualTo(expectedStatus.value());
        assertThat(body.get("error")).isEqualTo(expectedStatus.getReasonPhrase());
        assertThat(body.get("message")).isEqualTo(expectedMessage);

        assertThat(body.get("timestamp")).isInstanceOf(String.class);
        assertThat(Instant.parse((String) body.get("timestamp"))).isNotNull();
    }

    @Test
    void shouldHandleResourceNotFound() {
        var response = handler.notFound(
                new ResourceNotFoundException("Medicine not found")
        );

        assertResponse(response, HttpStatus.NOT_FOUND, "Medicine not found");
    }

    @Test
    void shouldHandleInvalidInventoryOperation() {
        var response = handler.invalid(
                new InvalidInventoryOperationException("Insufficient stock")
        );

        assertResponse(
                response,
                HttpStatus.UNPROCESSABLE_ENTITY,
                "Insufficient stock"
        );
    }

    @Test
    void shouldHandleValidationErrors() {
        BeanPropertyBindingResult bindingResult =
                new BeanPropertyBindingResult(new Object(), "request");

        bindingResult.addError(
                new FieldError("request", "email", "must be valid")
        );

        bindingResult.addError(
                new FieldError("request", "password", "must not be blank")
        );

        MethodArgumentNotValidException exception =
                new MethodArgumentNotValidException(null, bindingResult);

        var response = handler.validation(exception);

        assertResponse(
                response,
                HttpStatus.BAD_REQUEST,
                "email must be valid; password must not be blank"
        );
    }

    @Test
    void shouldHandleBadCredentials() {
        var response = handler.badCredentials(
                new BadCredentialsException("Authentication failed")
        );

        assertResponse(
                response,
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
        );
    }

    @Test
    void shouldHandleAccessDenied() {
        var response = handler.denied(
                new AccessDeniedException("Access denied")
        );

        assertResponse(response, HttpStatus.FORBIDDEN, "Access denied");
    }

    @Test
    void shouldHandleIllegalArgument() {
        var response = handler.illegal(
                new IllegalArgumentException("Invalid quantity")
        );

        assertResponse(response, HttpStatus.BAD_REQUEST, "Invalid quantity");
    }
}
