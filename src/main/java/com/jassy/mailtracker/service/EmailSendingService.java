package com.jassy.mailtracker.service;

import com.jassy.mailtracker.dto.SendEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.exception.EmailNotConfiguredException;
import com.jassy.mailtracker.exception.EmailPersistenceException;
import com.jassy.mailtracker.exception.EmailSendException;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * Sends a real email through the configured provider (SMTP/Gmail by default,
 * or Brevo when {@code mailtracker.mail.provider=brevo}).
 *
 * Order of operations is deliberate:
 *   1. fail fast when the provider is not configured (nothing is stored),
 *   2. submit the message to the provider,
 *   3. persist SENT only after the provider accepts it, or persist FAILED
 *      when an actual send attempt is rejected/fails.
 *
 * "SENT" means the configured provider accepted the message for delivery.
 * It is not a guarantee that the recipient received or read it.
 *
 * Credentials are read from configuration/environment and are never logged or
 * returned in responses.
 */
@Service
public class EmailSendingService {

    private static final Logger log = LoggerFactory.getLogger(EmailSendingService.class);

    private final JavaMailSender mailSender;
    private final BrevoEmailSender brevoEmailSender;
    private final EmailService emailService;
    private final String provider;
    private final String username;
    private final String password;
    private final String fromAddress;

    public EmailSendingService(
            JavaMailSender mailSender,
            BrevoEmailSender brevoEmailSender,
            EmailService emailService,
            @Value("${mailtracker.mail.provider:smtp}") String provider,
            @Value("${spring.mail.username:}") String username,
            @Value("${spring.mail.password:}") String password,
            @Value("${mailtracker.mail.from:${spring.mail.username:}}") String fromAddress) {
        this.mailSender = mailSender;
        this.brevoEmailSender = brevoEmailSender;
        this.emailService = emailService;
        this.provider = provider == null ? "smtp" : provider.trim();
        this.username = username;
        this.password = password;
        this.fromAddress = fromAddress;
    }

    /**
     * Sends the email and stores the outcome.
     *
     * <p>On success the record is stored as SENT. On a provider send failure the
     * attempt is stored as FAILED (best effort, without masking the original
     * failure) and the provider exception is rethrown with the existing 502
     * contract.</p>
     *
     * @throws EmailNotConfiguredException when provider credentials are missing
     * @throws EmailSendException          when the provider rejects or fails the message
     * @throws EmailPersistenceException   when the provider accepted it but saving failed
     */
    public Email sendAndSave(SendEmailRequest request) {
        String recipient = request.recipient().trim();
        String subject = request.subject().trim();
        String body = request.body();

        try {
            if (usesBrevo()) {
                brevoEmailSender.send(recipient, subject, body);
            } else {
                requireConfigured();
                submitToSmtp(recipient, subject, body);
            }
        } catch (EmailSendException ex) {
            persistFailedAttempt(recipient, subject, body);
            throw ex;
        }

        try {
            return emailService.saveSentEmail(recipient, subject, body);
        } catch (RuntimeException ex) {
            log.error("Email provider accepted the message but persisting the email record failed");
            throw new EmailPersistenceException(providerDisplayName(), ex);
        }
    }

    /**
     * Best-effort recording of a failed send attempt. A persistence problem
     * here must not hide the original provider error.
     */
    private void persistFailedAttempt(String recipient, String subject, String body) {
        try {
            emailService.saveFailedEmail(recipient, subject, body);
        } catch (RuntimeException ex) {
            log.error("Could not persist FAILED email record after send failure ({})",
                    ex.getClass().getSimpleName());
        }
    }

    private boolean usesBrevo() {
        return "brevo".equalsIgnoreCase(provider);
    }

    private String providerDisplayName() {
        return usesBrevo() ? "Brevo" : "the SMTP server";
    }

    private void requireConfigured() {
        if (isBlank(username) || isBlank(password)) {
            log.warn("Email sending requested but MAIL_USERNAME/MAIL_PASSWORD are not configured");
            throw new EmailNotConfiguredException();
        }
    }

    private void submitToSmtp(String recipient, String subject, String body) {
        String sender = isBlank(fromAddress) ? username : fromAddress;
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(sender);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(body, false);
            helper.setSentDate(new Date());

            mailSender.send(message);
        } catch (MailAuthenticationException ex) {
            // Never log the exception message: SMTP auth errors can echo the account name.
            log.warn("SMTP authentication failed; check MAIL_USERNAME and the Gmail app password");
            throw EmailSendException.authentication();
        } catch (MailException ex) {
            log.warn("SMTP submission failed ({})", ex.getClass().getSimpleName());
            throw EmailSendException.rejected();
        } catch (MessagingException ex) {
            log.warn("Could not build the MIME message ({})", ex.getClass().getSimpleName());
            throw EmailSendException.rejected();
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
