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
import org.springframework.dao.DataAccessException;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * Sends a real email through the configured SMTP server (Gmail by default).
 *
 * Order of operations is deliberate:
 *   1. fail fast when SMTP is not configured (nothing is stored),
 *   2. submit the message to SMTP,
 *   3. only after SMTP accepts it, persist the record with status SENT.
 *
 * "SENT" therefore means the SMTP server accepted the message for delivery.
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
     * Sends the email and stores it on success.
     *
     * @throws EmailNotConfiguredException when SMTP credentials are missing
     * @throws EmailSendException          when SMTP rejects the message
     * @throws EmailPersistenceException   when SMTP accepted it but saving failed
     */
    public Email sendAndSave(SendEmailRequest request) {
        String recipient = request.recipient().trim();
        String subject = request.subject().trim();
        String body = request.body();

        if (usesBrevo()) {
            brevoEmailSender.send(recipient, subject, body);
        } else {
            requireConfigured();
            submitToSmtp(recipient, subject, body);
        }

        Email email = new Email();
        email.setRecipient(recipient);
        email.setSubject(subject);
        email.setBody(body);

        try {
            // Existing behaviour: sets sentAt = now() and status = "SENT".
            return emailService.saveEmail(email);
        } catch (DataAccessException ex) {
            log.error("Email provider accepted the message but persisting the email record failed");
            throw new EmailPersistenceException(ex);
        }
    }

    private boolean usesBrevo() {
        return "brevo".equalsIgnoreCase(provider);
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
