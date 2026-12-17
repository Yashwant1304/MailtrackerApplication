
package com.jassy.mailtracker.service;

import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.repository.EmailRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class EmailService {

    private final EmailRepository emailRepository;

    public EmailService(EmailRepository emailRepository) {
        this.emailRepository = emailRepository;
    }

    // Save email details
    public Email saveEmail(Email email) {
        email.setSentAt(LocalDateTime.now());
        email.setStatus("SENT");

        return emailRepository.save(email);
    }

    // Get all emails
    public List<Email> getAllEmails() {
        return emailRepository.findAll();
    }

    // Get email by ID
    public Email getEmailById(Long id) {
        return emailRepository.findById(id).orElse(null);
    }
}

