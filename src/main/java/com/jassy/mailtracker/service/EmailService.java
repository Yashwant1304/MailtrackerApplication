package com.jassy.mailtracker.service;

import com.jassy.mailtracker.dto.SaveEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.entity.EmailStatus;
import com.jassy.mailtracker.repository.EmailRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class EmailService {

    private final EmailRepository emailRepository;

    public EmailService(EmailRepository emailRepository) {
        this.emailRepository = emailRepository;
    }

    /**
     * Records an email that was saved through POST /api/emails without this
     * backend sending it. Status is RECORDED, never SENT.
     */
    public Email recordEmail(SaveEmailRequest request) {
        String requestedTrackingId = normalizeTrackingId(request.trackingId());
        if (requestedTrackingId != null) {
            // Clients generate the tracking token before sending so it can be
            // embedded in the message. Re-posting the same token is idempotent.
            Email existing = emailRepository.findByTrackingId(requestedTrackingId).orElse(null);
            if (existing != null) {
                return existing;
            }
        }
        Email email = buildEmail(request.recipient().trim(), request.subject().trim(), request.body());
        email.setTrackingId(requestedTrackingId != null ? requestedTrackingId : generateTrackingId());
        return saveEmail(email, EmailStatus.RECORDED);
    }

    /** Persists a message accepted by the configured SMTP/Brevo provider. */
    public Email saveSentEmail(String recipient, String subject, String body) {
        return saveEmail(buildEmail(recipient, subject, body), EmailStatus.SENT);
    }

    /** Persists a failed provider send attempt for later inspection/analytics. */
    public Email saveFailedEmail(String recipient, String subject, String body) {
        return saveEmail(buildEmail(recipient, subject, body), EmailStatus.FAILED);
    }

    /**
     * Backwards-compatible persistence helper. It never marks a record SENT
     * and never allows a caller-supplied ID to overwrite an existing row.
     */
    public Email saveEmail(Email email) {
        return saveEmail(email, EmailStatus.RECORDED);
    }

    /**
     * Saves a new email with an explicitly controlled status. The ID is always
     * cleared so JPA inserts a new row instead of merging into an existing one.
     */
    public Email saveEmail(Email email, EmailStatus status) {
        email.setId(null);
        email.setSentAt(LocalDateTime.now());
        email.setStatus(status.name());
        String trackingId = normalizeTrackingId(email.getTrackingId());
        if (trackingId == null) {
            trackingId = generateTrackingId();
        }
        email.setTrackingId(trackingId);
        return emailRepository.save(email);
    }

    private static String normalizeTrackingId(String trackingId) {
        if (trackingId == null) {
            return null;
        }
        String trimmed = trackingId.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String generateTrackingId() {
        String candidate = UUID.randomUUID().toString().replace("-", "");
        while (emailRepository.findByTrackingId(candidate).isPresent()) {
            candidate = UUID.randomUUID().toString().replace("-", "");
        }
        return candidate;
    }

    // Get all emails
    public List<Email> getAllEmails() {
        return emailRepository.findAll();
    }

    // Get email by ID
    public Email getEmailById(Long id) {
        return emailRepository.findById(id).orElse(null);
    }

    private static Email buildEmail(String recipient, String subject, String body) {
        Email email = new Email();
        email.setRecipient(recipient);
        email.setSubject(subject);
        email.setBody(body);
        return email;
    }
}
