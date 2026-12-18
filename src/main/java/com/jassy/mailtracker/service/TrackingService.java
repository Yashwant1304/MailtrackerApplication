package com.jassy.mailtracker.service;

import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.entity.EmailEvent;
import com.jassy.mailtracker.repository.EmailEventRepository;
import com.jassy.mailtracker.repository.EmailRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Records and reads email open events. The tracking pixel endpoint calls
 * {@link #recordOpen(String, String)} for every request; unknown or malformed
 * tokens are ignored silently.
 */
@Service
public class TrackingService {

    public static final String EVENT_OPEN = "OPEN";

    private static final Pattern TRACKING_ID_PATTERN = Pattern.compile("^[A-Za-z0-9]{16,64}$");
    private static final int MAX_USER_AGENT_LENGTH = 512;

    private final EmailRepository emailRepository;
    private final EmailEventRepository emailEventRepository;

    public TrackingService(EmailRepository emailRepository, EmailEventRepository emailEventRepository) {
        this.emailRepository = emailRepository;
        this.emailEventRepository = emailEventRepository;
    }

    /**
     * Records an OPEN event if the token belongs to a known email.
     *
     * @return true when an event was recorded
     */
    public boolean recordOpen(String trackingId, String userAgent) {
        if (trackingId == null || !TRACKING_ID_PATTERN.matcher(trackingId).matches()) {
            return false;
        }
        Optional<Email> email = emailRepository.findByTrackingId(trackingId);
        if (email.isEmpty()) {
            return false;
        }

        EmailEvent event = new EmailEvent();
        event.setEmailId(email.get().getId());
        event.setType(EVENT_OPEN);
        event.setOpenedAt(LocalDateTime.now());
        event.setUserAgent(truncateUserAgent(userAgent));
        emailEventRepository.save(event);
        return true;
    }

    public List<EmailEvent> getEventsForEmail(Long emailId) {
        return emailEventRepository.findByEmailIdOrderByOpenedAtAscIdAsc(emailId);
    }

    private static String truncateUserAgent(String userAgent) {
        if (userAgent == null) {
            return null;
        }
        String trimmed = userAgent.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() > MAX_USER_AGENT_LENGTH
                ? trimmed.substring(0, MAX_USER_AGENT_LENGTH)
                : trimmed;
    }
}
