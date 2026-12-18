package com.jassy.mailtracker.service;

import com.jassy.mailtracker.dto.SaveEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.entity.EmailStatus;
import com.jassy.mailtracker.repository.EmailRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EmailServiceTest {

    private EmailRepository emailRepository;
    private EmailService emailService;

    @BeforeEach
    void setUp() {
        emailRepository = mock(EmailRepository.class);
        when(emailRepository.save(any(Email.class))).thenAnswer(invocation -> invocation.getArgument(0));
        emailService = new EmailService(emailRepository);
    }

    @Test
    void recordEmailStoresRecordedStatusNotSent() {
        Email saved = emailService.recordEmail(
                new SaveEmailRequest("recipient@example.com", "Subject", "Body"));

        assertThat(saved.getId()).isNull();
        assertThat(saved.getRecipient()).isEqualTo("recipient@example.com");
        assertThat(saved.getSubject()).isEqualTo("Subject");
        assertThat(saved.getBody()).isEqualTo("Body");
        assertThat(saved.getStatus()).isEqualTo(EmailStatus.RECORDED.name());
        assertThat(saved.getStatus()).isNotEqualTo(EmailStatus.SENT.name());
        assertThat(saved.getSentAt()).isNotNull();
        assertThat(saved.getTrackingId()).matches("[A-Za-z0-9]{32}");
        verify(emailRepository).save(any(Email.class));
    }

    @Test
    void recordEmailKeepsClientTrackingId() {
        String token = "abcdef1234567890";
        when(emailRepository.findByTrackingId(token)).thenReturn(java.util.Optional.empty());

        Email saved = emailService.recordEmail(
                new SaveEmailRequest("recipient@example.com", "Subject", "Body", token));

        assertThat(saved.getTrackingId()).isEqualTo(token);
        verify(emailRepository).save(any(Email.class));
    }

    @Test
    void recordEmailWithExistingTrackingIdReturnsExistingRecord() {
        String token = "abcdef1234567890";
        Email existing = new Email();
        existing.setId(44L);
        existing.setTrackingId(token);
        when(emailRepository.findByTrackingId(token)).thenReturn(java.util.Optional.of(existing));

        Email result = emailService.recordEmail(
                new SaveEmailRequest("recipient@example.com", "Subject", "Body", token));

        assertThat(result.getId()).isEqualTo(44L);
        org.mockito.Mockito.verify(emailRepository, org.mockito.Mockito.never()).save(any(Email.class));
    }

    @Test
    void saveEmailClearsCallerSuppliedIdAndDoesNotMarkSent() {
        Email existing = new Email();
        existing.setId(999L);
        existing.setRecipient("recipient@example.com");
        existing.setSubject("Subject");
        existing.setBody("Body");
        existing.setStatus(EmailStatus.SENT.name());

        Email saved = emailService.saveEmail(existing);

        assertThat(saved.getId()).isNull();
        assertThat(saved.getStatus()).isEqualTo(EmailStatus.RECORDED.name());
        verify(emailRepository).save(existing);
    }

    @Test
    void saveSentEmailStoresSentStatus() {
        Email saved = emailService.saveSentEmail("recipient@example.com", "Subject", "Body");

        assertThat(saved.getStatus()).isEqualTo(EmailStatus.SENT.name());
        assertThat(saved.getRecipient()).isEqualTo("recipient@example.com");
    }

    @Test
    void saveFailedEmailStoresFailedStatus() {
        Email saved = emailService.saveFailedEmail("recipient@example.com", "Subject", "Body");

        assertThat(saved.getStatus()).isEqualTo(EmailStatus.FAILED.name());
        assertThat(saved.getId()).isNull();
    }
}
