package com.jassy.mailtracker.controller;

import com.jassy.mailtracker.entity.EmailEvent;
import com.jassy.mailtracker.service.EmailService;
import com.jassy.mailtracker.service.TrackingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/emails")
public class EmailEventController {

    private final EmailService emailService;
    private final TrackingService trackingService;

    public EmailEventController(EmailService emailService, TrackingService trackingService) {
        this.emailService = emailService;
        this.trackingService = trackingService;
    }

    @GetMapping("/{id}/events")
    public ResponseEntity<List<EmailEvent>> getEvents(@PathVariable Long id) {
        if (emailService.getEmailById(id) == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(trackingService.getEventsForEmail(id));
    }
}
