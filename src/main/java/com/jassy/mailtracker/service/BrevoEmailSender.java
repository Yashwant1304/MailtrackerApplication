package com.jassy.mailtracker.service;

import com.jassy.mailtracker.exception.EmailNotConfiguredException;
import com.jassy.mailtracker.exception.EmailSendException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends email through Brevo's transactional HTTP API over HTTPS (port 443).
 *
 * Used when {@code mailtracker.mail.provider=brevo}. This exists because some
 * managed hosts (e.g. Railway) block outbound SMTP ports (25/465/587), while
 * HTTPS egress is allowed.
 *
 * The API key is read from configuration/environment and is never logged or
 * included in error responses.
 */
@Component
public class BrevoEmailSender {

    private static final Logger log = LoggerFactory.getLogger(BrevoEmailSender.class);

    private final RestClient restClient;
    private final String apiKey;
    private final String fromAddress;
    private final String fromName;
    private final String apiUrl;

    public BrevoEmailSender(
            @Value("${mailtracker.mail.brevo.api-key:}") String apiKey,
            @Value("${mailtracker.mail.from:}") String fromAddress,
            @Value("${mailtracker.mail.from-name:MailTracker}") String fromName,
            @Value("${mailtracker.mail.brevo.api-url:https://api.brevo.com/v3/smtp/email}") String apiUrl) {
        this.restClient = RestClient.create();
        this.apiKey = apiKey;
        this.fromAddress = fromAddress;
        this.fromName = fromName;
        this.apiUrl = apiUrl;
    }

    public void send(String recipient, String subject, String body) {
        requireConfigured();

        Map<String, Object> sender = new LinkedHashMap<>();
        sender.put("email", fromAddress);
        if (!isBlank(fromName)) {
            sender.put("name", fromName);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sender", sender);
        payload.put("to", List.of(Map.of("email", recipient)));
        payload.put("subject", subject);
        payload.put("textContent", body);
        try {
            ResponseEntity<String> response = restClient.post()
                    .uri(apiUrl)
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toEntity(String.class);

            if (response.getStatusCode().value() >= 300) {
                log.warn("Brevo API returned non-success status {}", response.getStatusCode().value());
                throw EmailSendException.providerRejected();
            }
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            log.warn("Brevo API rejected the message with status {}", status);
            if (status == 401 || status == 403) {
                throw EmailSendException.providerAuthentication();
            }
            throw EmailSendException.providerRejected();
        } catch (RestClientException ex) {
            // Never log the raw exception: request details include the api-key header.
            log.warn("Brevo API request failed ({})", ex.getClass().getSimpleName());
            throw EmailSendException.providerRejected();
        }
    }

    private void requireConfigured() {
        if (isBlank(apiKey) || isBlank(fromAddress)) {
            log.warn("Email sending requested with provider=brevo but BREVO_API_KEY/MAIL_FROM are not configured");
            throw new EmailNotConfiguredException(
                    "Email sending is not configured. Set BREVO_API_KEY and MAIL_FROM (a Brevo-verified sender address).");
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
