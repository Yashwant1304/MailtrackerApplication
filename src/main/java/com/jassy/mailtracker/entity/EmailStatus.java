package com.jassy.mailtracker.entity;

/**
 * Status values stored on {@link Email#getStatus()}.
 *
 * <p>Kept as an enum for type-safe internal writes, while {@code Email.status}
 * remains a String so existing database rows with legacy values can still be
 * read without a destructive schema migration.</p>
 */
public enum EmailStatus {
    /** Accepted by the configured SMTP server or Brevo API. Not proof of delivery. */
    SENT,
    /** A send attempt was made, but the provider rejected or could not accept it. */
    FAILED,
    /** Saved through POST /api/emails without this backend sending the message. */
    RECORDED
}
