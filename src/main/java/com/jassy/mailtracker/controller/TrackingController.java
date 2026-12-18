package com.jassy.mailtracker.controller;

import com.jassy.mailtracker.service.TrackingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.Base64;
import java.util.Locale;

/**
 * Public tracking pixel. Returns a 1x1 transparent PNG for every request so
 * unknown tokens get the same response and mail clients never show a broken
 * image. When the token matches a recorded email, an OPEN event is saved.
 */
@RestController
@RequestMapping("/api/track")
public class TrackingController {

    private static final Logger log = LoggerFactory.getLogger(TrackingController.class);

    private static final byte[] TRANSPARENT_PIXEL = Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=");

    private final TrackingService trackingService;

    public TrackingController(TrackingService trackingService) {
        this.trackingService = trackingService;
    }

    @GetMapping("/open/{trackingId}.png")
    public ResponseEntity<byte[]> open(@PathVariable String trackingId,
                                       @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent,
                                       @RequestHeader(value = HttpHeaders.REFERER, required = false) String referer) {
        try {
            // The extension inserts the pixel into the Gmail compose DOM right
            // before sending. The sender's own Gmail page loads that image as
            // soon as it is inserted, which would otherwise be recorded as an
            // immediate self-open before the recipient ever sees the message.
            if (isGmailWebPageRequest(referer)) {
                log.debug("Ignoring tracking request loaded by the Gmail web UI");
            } else {
                trackingService.recordOpen(trackingId, userAgent);
            }
        } catch (RuntimeException ex) {
            // Tracking must never break message rendering for the recipient.
            log.warn("Could not record open event: {}", ex.getClass().getSimpleName());
        }

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.noStore().mustRevalidate())
                .header(HttpHeaders.PRAGMA, "no-cache")
                .header(HttpHeaders.EXPIRES, "0")
                .body(TRANSPARENT_PIXEL);
    }

    static boolean isGmailWebPageRequest(String referer) {
        if (referer == null || referer.isBlank()) {
            return false;
        }
        try {
            String host = URI.create(referer.trim()).getHost();
            if (host == null) {
                return false;
            }
            String normalized = host.toLowerCase(Locale.ROOT);
            return normalized.equals("mail.google.com") || normalized.endsWith(".mail.google.com");
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
