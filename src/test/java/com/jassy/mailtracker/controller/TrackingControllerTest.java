package com.jassy.mailtracker.controller;

import com.jassy.mailtracker.entity.EmailEvent;
import com.jassy.mailtracker.exception.GlobalExceptionHandler;
import com.jassy.mailtracker.service.EmailService;
import com.jassy.mailtracker.service.TrackingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDateTime;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class TrackingControllerTest {

    private TrackingService trackingService;
    private EmailService emailService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        trackingService = mock(TrackingService.class);
        emailService = mock(EmailService.class);
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new TrackingController(trackingService),
                        new EmailEventController(emailService, trackingService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void trackingPixelRecordsOpenAndReturnsNoStorePng() throws Exception {
        String token = "abcdef1234567890";
        when(trackingService.recordOpen(token, "TestAgent")).thenReturn(true);

        mockMvc.perform(get("/api/track/open/" + token + ".png")
                        .header(HttpHeaders.USER_AGENT, "TestAgent"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andExpect(header().string(HttpHeaders.PRAGMA, "no-cache"));

        verify(trackingService).recordOpen(token, "TestAgent");
    }

    @Test
    void trackingPixelIgnoresLoaderFromGmailWebUi() throws Exception {
        String token = "abcdef1234567890";

        mockMvc.perform(get("/api/track/open/" + token + ".png")
                        .header(HttpHeaders.USER_AGENT, "Mozilla/5.0 Chrome/159")
                        .header(HttpHeaders.REFERER, "https://mail.google.com/"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"));

        verify(trackingService, never()).recordOpen(token, "Mozilla/5.0 Chrome/159");
    }

    @Test
    void trackingPixelStillRecordsForOtherReferers() throws Exception {
        String token = "abcdef1234567890";
        when(trackingService.recordOpen(token, "GmailProxy")).thenReturn(true);

        mockMvc.perform(get("/api/track/open/" + token + ".png")
                        .header(HttpHeaders.USER_AGENT, "GmailProxy")
                        .header(HttpHeaders.REFERER, "https://outlook.office.com/"))
                .andExpect(status().isOk());

        verify(trackingService).recordOpen(token, "GmailProxy");
    }

    @Test
    void trackingPixelStillReturnsImageWhenRecordingFails() throws Exception {
        String token = "abcdef1234567890";
        when(trackingService.recordOpen(token, null)).thenThrow(new RuntimeException("db down"));

        mockMvc.perform(get("/api/track/open/" + token + ".png"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"));
    }

    @Test
    void getEventsReturnsRecordedEvents() throws Exception {
        EmailEvent event = new EmailEvent();
        event.setId(1L);
        event.setEmailId(21L);
        event.setType("OPEN");
        event.setOpenedAt(LocalDateTime.of(2026, 12, 19, 10, 30));
        event.setUserAgent("Gmail iOS");
        when(emailService.getEmailById(21L)).thenReturn(new com.jassy.mailtracker.entity.Email());
        when(trackingService.getEventsForEmail(21L)).thenReturn(List.of(event));

        mockMvc.perform(get("/api/emails/21/events"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].type").value("OPEN"))
                .andExpect(jsonPath("$[0].openedAt").exists())
                .andExpect(jsonPath("$[0].userAgent").value("Gmail iOS"));
    }

    @Test
    void getEventsReturnsNotFoundForUnknownEmail() throws Exception {
        when(emailService.getEmailById(999L)).thenReturn(null);

        mockMvc.perform(get("/api/emails/999/events"))
                .andExpect(status().isNotFound());
    }
}
