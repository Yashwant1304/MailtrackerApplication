package com.jassy.mailtracker.service;

import com.jassy.mailtracker.dto.SendEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.entity.EmailStatus;
import com.jassy.mailtracker.exception.EmailNotConfiguredException;
import com.jassy.mailtracker.exception.EmailPersistenceException;
import com.jassy.mailtracker.exception.EmailSendException;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class EmailSendingServiceTest {

    private JavaMailSender mailSender;
    private BrevoEmailSender brevoEmailSender;
    private EmailService emailService;
    private MimeMessage mimeMessage;

    @BeforeEach
    void setUp() {
        mailSender = mock(JavaMailSender.class);
        brevoEmailSender = mock(BrevoEmailSender.class);
        emailService = mock(EmailService.class);
        mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
    }

    @Test
    void smtpSuccessSavesSentRecord() {
        Email saved = emailWithStatus(EmailStatus.SENT);
        when(emailService.saveSentEmail("recipient@example.com", "Subject", "Body")).thenReturn(saved);
        EmailSendingService service = smtpService("user", "password");

        Email result = service.sendAndSave(
                new SendEmailRequest(" recipient@example.com ", " Subject ", "Body"));

        assertThat(result.getStatus()).isEqualTo(EmailStatus.SENT.name());
        verify(mailSender).send(mimeMessage);
        verify(emailService).saveSentEmail("recipient@example.com", "Subject", "Body");
        verify(emailService, never()).saveFailedEmail(any(), any(), any());
    }

    @Test
    void smtpFailureSavesFailedAttemptAndRethrowsProviderError() {
        doThrow(new MailSendException("smtp down")).when(mailSender).send(any(MimeMessage.class));
        EmailSendingService service = smtpService("user", "password");

        assertThatThrownBy(() -> service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body")))
                .isInstanceOf(EmailSendException.class)
                .hasMessage("The SMTP server did not accept the message.");

        verify(emailService).saveFailedEmail("recipient@example.com", "Subject", "Body");
        verify(emailService, never()).saveSentEmail(any(), any(), any());
    }

    @Test
    void brevoSuccessSavesSentRecord() {
        Email saved = emailWithStatus(EmailStatus.SENT);
        when(emailService.saveSentEmail("recipient@example.com", "Subject", "Body")).thenReturn(saved);
        EmailSendingService service = brevoService();

        Email result = service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body"));

        assertThat(result.getStatus()).isEqualTo(EmailStatus.SENT.name());
        verify(brevoEmailSender).send("recipient@example.com", "Subject", "Body");
        verify(emailService).saveSentEmail("recipient@example.com", "Subject", "Body");
    }

    @Test
    void brevoFailureSavesFailedAttemptAndRethrowsProviderError() {
        doThrow(EmailSendException.providerRejected())
                .when(brevoEmailSender).send("recipient@example.com", "Subject", "Body");
        EmailSendingService service = brevoService();

        assertThatThrownBy(() -> service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body")))
                .isInstanceOf(EmailSendException.class)
                .hasMessage("The email provider did not accept the message.");

        verify(emailService).saveFailedEmail("recipient@example.com", "Subject", "Body");
        verify(emailService, never()).saveSentEmail(any(), any(), any());
    }

    @Test
    void failureRecordingErrorDoesNotMaskOriginalProviderError() {
        doThrow(new MailSendException("smtp down")).when(mailSender).send(any(MimeMessage.class));
        when(emailService.saveFailedEmail("recipient@example.com", "Subject", "Body"))
                .thenThrow(new DataIntegrityViolationException("db unavailable"));
        EmailSendingService service = smtpService("user", "password");

        assertThatThrownBy(() -> service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body")))
                .isInstanceOf(EmailSendException.class)
                .hasMessage("The SMTP server did not accept the message.");
    }

    @Test
    void notConfiguredSmtpDoesNotPersistAnything() {
        EmailSendingService service = smtpService("", "");

        assertThatThrownBy(() -> service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body")))
                .isInstanceOf(EmailNotConfiguredException.class);

        verifyNoInteractions(emailService);
    }

    @Test
    void persistenceFailureAfterSmtpAcceptanceUsesSmtpSpecificMessage() {
        when(emailService.saveSentEmail("recipient@example.com", "Subject", "Body"))
                .thenThrow(new DataIntegrityViolationException("db error"));
        EmailSendingService service = smtpService("user", "password");

        assertThatThrownBy(() -> service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body")))
                .isInstanceOf(EmailPersistenceException.class)
                .hasMessageContaining("accepted by the SMTP server")
                .hasMessageContaining("Do not retry sending it blindly");
    }

    @Test
    void persistenceFailureAfterBrevoAcceptanceDoesNotMentionSmtp() {
        when(emailService.saveSentEmail("recipient@example.com", "Subject", "Body"))
                .thenThrow(new DataIntegrityViolationException("db error"));
        EmailSendingService service = brevoService();

        assertThatThrownBy(() -> service.sendAndSave(
                new SendEmailRequest("recipient@example.com", "Subject", "Body")))
                .isInstanceOf(EmailPersistenceException.class)
                .hasMessageContaining("accepted by Brevo")
                .hasMessageNotContaining("SMTP");
    }

    private EmailSendingService smtpService(String username, String password) {
        return new EmailSendingService(
                mailSender, brevoEmailSender, emailService, "smtp", username, password, "");
    }

    private EmailSendingService brevoService() {
        return new EmailSendingService(
                mailSender, brevoEmailSender, emailService, "brevo", "", "", "");
    }

    private static Email emailWithStatus(EmailStatus status) {
        Email email = new Email();
        email.setId(1L);
        email.setRecipient("recipient@example.com");
        email.setSubject("Subject");
        email.setBody("Body");
        email.setStatus(status.name());
        return email;
    }
}
