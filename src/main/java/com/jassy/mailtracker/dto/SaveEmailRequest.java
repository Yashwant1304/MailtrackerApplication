package com.jassy.mailtracker.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/emails.
 *
 * <p>Only the fields a client may provide are accepted. The server owns
 * {@code id}, {@code sentAt} and {@code status}; a caller-supplied {@code id}
 * therefore cannot update or overwrite an existing email record.</p>
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record SaveEmailRequest(

        @NotBlank(message = "recipient is required")
        @Email(message = "recipient must be a valid email address")
        @Size(max = 320, message = "recipient must be at most 320 characters")
        String recipient,

        @NotBlank(message = "subject is required")
        @Size(max = 200, message = "subject must be at most 200 characters")
        @Pattern(regexp = "^[^\\r\\n]*$", message = "subject must not contain line breaks")
        String subject,

        @NotBlank(message = "body is required")
        @Size(max = 20000, message = "body must be at most 20000 characters")
        String body,

        @Pattern(regexp = "^[A-Za-z0-9]{16,64}$",
                message = "trackingId must be 16-64 alphanumeric characters")
        String trackingId
) {

    public SaveEmailRequest(String recipient, String subject, String body) {
        this(recipient, subject, body, null);
    }
}
