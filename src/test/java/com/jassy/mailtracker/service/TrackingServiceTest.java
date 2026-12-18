package com.jassy.mailtracker.service;

import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.entity.EmailEvent;
import com.jassy.mailtracker.repository.EmailEventRepository;
import com.jassy.mailtracker.repository.EmailRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class TrackingServiceTest {

    private EmailRepository emailRepository;
    private EmailEventRepository emailEventRepository;
    private TrackingService trackingService;

    @BeforeEach
    void setUp() {
        emailRepository = mock(EmailRepository.class);
        emailEventRepository = mock(EmailEventRepository.class);
        when(emailEventRepository.save(any(EmailEvent.class))).thenAnswer(invocation -> invocation.getArgument(0));
        trackingService = new TrackingService(emailRepository, emailEventRepository);
    }

    @Test
    void recordOpenSavesEventForKnownToken() {
        Email email = new Email();
        email.setId(42L);
        String token = "abcdef1234567890";
        when(emailRepository.findByTrackingId(token)).thenReturn(Optional.of(email));

        boolean recorded = trackingService.recordOpen(token, "Mozilla/5.0 Test");

        assertThat(recorded).isTrue();
        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventRepository).save(captor.capture());
        EmailEvent event = captor.getValue();
        assertThat(event.getEmailId()).isEqualTo(42L);
        assertThat(event.getType()).isEqualTo(TrackingService.EVENT_OPEN);
        assertThat(event.getOpenedAt()).isNotNull();
        assertThat(event.getUserAgent()).isEqualTo("Mozilla/5.0 Test");
    }

    @Test
    void recordOpenIgnoresUnknownToken() {
        when(emailRepository.findByTrackingId("abcdef1234567890")).thenReturn(Optional.empty());

        assertThat(trackingService.recordOpen("abcdef1234567890", "UA")).isFalse();
        verify(emailEventRepository, never()).save(any());
    }

    @Test
    void recordOpenIgnoresMalformedTokenWithoutQueryingRepository() {
        assertThat(trackingService.recordOpen("short", "UA")).isFalse();
        assertThat(trackingService.recordOpen("../bad token", "UA")).isFalse();
        assertThat(trackingService.recordOpen(null, "UA")).isFalse();
        verifyNoInteractions(emailRepository);
        verifyNoInteractions(emailEventRepository);
    }

    @Test
    void recordOpenTruncatesLongUserAgent() {
        Email email = new Email();
        email.setId(7L);
        String token = "abcdef1234567890";
        when(emailRepository.findByTrackingId(token)).thenReturn(Optional.of(email));
        String longAgent = "a".repeat(600);

        trackingService.recordOpen(token, longAgent);

        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventRepository).save(captor.capture());
        assertThat(captor.getValue().getUserAgent()).hasSize(512);
    }

    @Test
    void getEventsForEmailReturnsRepositoryEvents() {
        EmailEvent event = new EmailEvent();
        event.setEmailId(5L);
        when(emailEventRepository.findByEmailIdOrderByOpenedAtAscIdAsc(5L)).thenReturn(List.of(event));

        assertThat(trackingService.getEventsForEmail(5L)).containsExactly(event);
    }
}
