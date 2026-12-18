package com.jassy.mailtracker.controller;

import com.jassy.mailtracker.dto.SaveEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.service.EmailService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/emails")
public class EmailController {

    private final EmailService emailService;

    public EmailController(EmailService emailService) {
        this.emailService = emailService;
    }

    // Save email without sending it through the backend
    @PostMapping
    public ResponseEntity<Email> saveEmail(@Valid @RequestBody SaveEmailRequest request) {
        return ResponseEntity.ok(emailService.recordEmail(request));
    }

    // Get all emails
    @GetMapping
    public ResponseEntity<List<Email>> getAllEmails() {
        return ResponseEntity.ok(emailService.getAllEmails());
    }

    // Get email by ID
    @GetMapping("/{id}")
    public ResponseEntity<Email> getEmailById(@PathVariable Long id) {
        Email email = emailService.getEmailById(id);

        if (email == null) {
            return ResponseEntity.notFound().build();
        }

        return ResponseEntity.ok(email);
    }
}
