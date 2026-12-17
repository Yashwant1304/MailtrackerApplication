package com.jassy.mailtracker.controller;

import com.jassy.mailtracker.dto.SendEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.service.EmailSendingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * New endpoint kept separate from EmailController so the existing
 * POST /api/emails contract is preserved untouched.
 */
@RestController
@RequestMapping("/api/emails")
public class EmailSendController {

    private final EmailSendingService emailSendingService;

    public EmailSendController(EmailSendingService emailSendingService) {
        this.emailSendingService = emailSendingService;
    }

    /**
     * Sends a real email through Gmail SMTP and stores it only after the SMTP
     * server accepted the message.
     */
    @PostMapping("/send")
    public ResponseEntity<Email> sendEmail(@Valid @RequestBody SendEmailRequest request) {
        Email saved = emailSendingService.sendAndSave(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}
