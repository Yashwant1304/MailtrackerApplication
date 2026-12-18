package com.jassy.mailtracker.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * A single tracked interaction for an email. Currently only {@code OPEN}
 * events are recorded when the tracking pixel is requested.
 *
 * <p>An open event means the tracking image was fetched; it is not proof the
 * message was actually read.</p>
 */
@Entity
@Table(name = "email_events", indexes = {
        @Index(name = "idx_email_events_email_id", columnList = "email_id")
})
public class EmailEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "email_id", nullable = false)
    private Long emailId;

    @Column(nullable = false, length = 16)
    private String type;

    @Column(name = "opened_at", nullable = false)
    private LocalDateTime openedAt;

    @Column(name = "user_agent", length = 512)
    private String userAgent;

    public EmailEvent() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getEmailId() {
        return emailId;
    }

    public void setEmailId(Long emailId) {
        this.emailId = emailId;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public LocalDateTime getOpenedAt() {
        return openedAt;
    }

    public void setOpenedAt(LocalDateTime openedAt) {
        this.openedAt = openedAt;
    }

    public String getUserAgent() {
        return userAgent;
    }

    public void setUserAgent(String userAgent) {
        this.userAgent = userAgent;
    }
}
