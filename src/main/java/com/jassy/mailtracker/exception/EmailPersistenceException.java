package com.jassy.mailtracker.exception;

/**
 * The configured email provider accepted the message but the record could not
 * be stored. Mapped to HTTP 500 with an explicit message, so the caller knows
 * the email was already accepted by the provider and should not be retried
 * blindly.
 */
public class EmailPersistenceException extends RuntimeException {

    public EmailPersistenceException(String acceptedBy, Throwable cause) {
        super("The email was accepted by " + acceptedBy
                + " but could not be saved to the database. Do not retry sending it blindly.", cause);
    }

    public EmailPersistenceException(Throwable cause) {
        this("the configured email provider", cause);
    }
}
