package com.jassy.mailtracker.exception;

/**
 * SMTP credentials or host are missing. Mapped to HTTP 503.
 */
public class EmailNotConfiguredException extends RuntimeException {

    public EmailNotConfiguredException() {
        super("Email sending is not configured. Set MAIL_USERNAME and MAIL_PASSWORD (Gmail app password).");
    }

    public EmailNotConfiguredException(String message) {
        super(message);
    }
}
