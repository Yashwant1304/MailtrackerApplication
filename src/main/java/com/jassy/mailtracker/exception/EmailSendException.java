package com.jassy.mailtracker.exception;

/**
 * The SMTP server refused the message or authentication failed. Mapped to HTTP 502.
 * The message is deliberately generic: it never echoes credentials or raw SMTP traces.
 */
public class EmailSendException extends RuntimeException {

    private final boolean authenticationFailure;

    private EmailSendException(String message, boolean authenticationFailure) {
        super(message);
        this.authenticationFailure = authenticationFailure;
    }

    public static EmailSendException authentication() {
        return new EmailSendException(
                "SMTP authentication failed. Verify MAIL_USERNAME and the Gmail app password.", true);
    }

    public static EmailSendException rejected() {
        return new EmailSendException("The SMTP server did not accept the message.", false);
    }

    public static EmailSendException providerAuthentication() {
        return new EmailSendException(
                "Email provider authentication failed. Verify BREVO_API_KEY and MAIL_FROM.", true);
    }

    public static EmailSendException providerRejected() {
        return new EmailSendException("The email provider did not accept the message.", false);
    }

    public boolean isAuthenticationFailure() {
        return authenticationFailure;
    }
}
