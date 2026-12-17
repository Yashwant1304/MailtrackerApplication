package com.jassy.mailtracker.exception;

/**
 * The SMTP server accepted the message but the record could not be stored.
 * Mapped to HTTP 500 with an explicit message, so the caller knows the email
 * was already sent and should not be retried blindly.
 */
public class EmailPersistenceException extends RuntimeException {

    public EmailPersistenceException(Throwable cause) {
        super("The email was accepted by SMTP but could not be saved to the database.", cause);
    }
}
