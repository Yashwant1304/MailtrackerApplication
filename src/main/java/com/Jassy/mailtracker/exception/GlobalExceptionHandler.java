package com.jassy.mailtracker.exception;

import com.jassy.mailtracker.dto.ApiError;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Turns exceptions raised by the new sending endpoint into clean JSON errors.
 * Handlers are intentionally specific so existing endpoints keep their
 * previous behaviour. No handler echoes credentials or raw exception traces.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex,
                                                     HttpServletRequest request) {
        Map<String, String> fields = new LinkedHashMap<>();
        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
            String message = fieldError.getDefaultMessage() == null ? "invalid value" : fieldError.getDefaultMessage();
            fields.merge(fieldError.getField(), message, (a, b) -> a + "; " + b);
        }
        return ResponseEntity.badRequest()
                .body(ApiError.validation(request.getRequestURI(), fields));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadable(HttpServletRequest request) {
        return badRequest(request, "Malformed JSON request body.");
    }

    @ExceptionHandler(EmailNotConfiguredException.class)
    public ResponseEntity<ApiError> handleNotConfigured(EmailNotConfiguredException ex,
                                                        HttpServletRequest request) {
        return error(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), request);
    }

    @ExceptionHandler(EmailSendException.class)
    public ResponseEntity<ApiError> handleSendFailure(EmailSendException ex,
                                                      HttpServletRequest request) {
        return error(HttpStatus.BAD_GATEWAY, ex.getMessage(), request);
    }

    @ExceptionHandler(EmailPersistenceException.class)
    public ResponseEntity<ApiError> handlePersistence(EmailPersistenceException ex,
                                                      HttpServletRequest request) {
        log.error("Email saved after SMTP acceptance failed: persistence error");
        return error(HttpStatus.INTERNAL_SERVER_ERROR, ex.getMessage(), request);
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ApiError> handleDataAccess(DataAccessException ex,
                                                     HttpServletRequest request) {
        log.error("Database error: {}", ex.getClass().getSimpleName());
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "A database error occurred.", request);
    }

    private ResponseEntity<ApiError> badRequest(HttpServletRequest request, String message) {
        return ResponseEntity.badRequest().body(
                ApiError.of(400, "Bad Request", message, request.getRequestURI()));
    }

    private ResponseEntity<ApiError> error(HttpStatus status, String message, HttpServletRequest request) {
        return ResponseEntity.status(status).body(
                ApiError.of(status.value(), status.getReasonPhrase(), message, request.getRequestURI()));
    }
}
