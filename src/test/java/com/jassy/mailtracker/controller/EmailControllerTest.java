package com.jassy.mailtracker.controller;

import com.jassy.mailtracker.dto.SaveEmailRequest;
import com.jassy.mailtracker.entity.Email;
import com.jassy.mailtracker.entity.EmailStatus;
import com.jassy.mailtracker.exception.EmailPersistenceException;
import com.jassy.mailtracker.exception.EmailSendException;
import com.jassy.mailtracker.exception.GlobalExceptionHandler;
import com.jassy.mailtracker.service.EmailSendingService;
import com.jassy.mailtracker.service.EmailService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class EmailControllerTest {

    private EmailService emailService;
    private EmailSendingService emailSendingService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        emailService = mock(EmailService.class);
        emailSendingService = mock(EmailSendingService.class);
        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new EmailController(emailService),
                        new EmailSendController(emailSendingService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setValidator(validator)
                .build();
    }

    @Test
    void getEmailsPreservesExistingListContract() throws Exception {
        when(emailService.getAllEmails()).thenReturn(List.of(emailSaved(21L, EmailStatus.SENT)));

        mockMvc.perform(get("/api/emails"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(21))
                .andExpect(jsonPath("$[0].recipient").value("recipient@example.com"))
                .andExpect(jsonPath("$[0].subject").value("Hello"))
                .andExpect(jsonPath("$[0].body").value("Body"))
                .andExpect(jsonPath("$[0].status").value("SENT"));
    }

    @Test
    void getEmailByIdReturnsExistingRecord() throws Exception {
        when(emailService.getEmailById(21L)).thenReturn(emailSaved(21L, EmailStatus.SENT));

        mockMvc.perform(get("/api/emails/21"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(21))
                .andExpect(jsonPath("$.status").value("SENT"));
    }

    @Test
    void postEmailIgnoresCallerSuppliedIdAndStatus() throws Exception {
        Email saved = emailSaved(7L, EmailStatus.RECORDED);
        when(emailService.recordEmail(any(SaveEmailRequest.class))).thenReturn(saved);

        mockMvc.perform(post("/api/emails")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"id":1,"recipient":"recipient@example.com","subject":"Hello",
                                 "body":"Body","status":"SENT","sentAt":"2020-01-01T00:00:00"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.status").value("RECORDED"));

        verify(emailService).recordEmail(any(SaveEmailRequest.class));
    }

    @Test
    void postEmailRejectsInvalidRecipient() throws Exception {
        mockMvc.perform(post("/api/emails")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"recipient":"not-an-email","subject":"Hello","body":"Body"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.recipient").exists());

        verifyNoInteractions(emailService);
    }

    @Test
    void postSendEmailRejectsRecipientOver320Characters() throws Exception {
        String longRecipient = "a".repeat(310) + "@example.com";
        String json = "{\"recipient\":\"" + longRecipient
                + "\",\"subject\":\"Hello\",\"body\":\"Body\"}";

        mockMvc.perform(post("/api/emails/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.recipient").exists());

        verifyNoInteractions(emailSendingService);
    }

    @Test
    void postSendEmailPreservesCreatedContract() throws Exception {
        Email saved = emailSaved(12L, EmailStatus.SENT);
        when(emailSendingService.sendAndSave(any())).thenReturn(saved);

        mockMvc.perform(post("/api/emails/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"recipient":"recipient@example.com","subject":"Hello","body":"Body"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(12))
                .andExpect(jsonPath("$.status").value("SENT"));
    }

    @Test
    void postSendEmailMapsProviderFailureToBadGateway() throws Exception {
        when(emailSendingService.sendAndSave(any())).thenThrow(EmailSendException.providerRejected());

        mockMvc.perform(post("/api/emails/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"recipient":"recipient@example.com","subject":"Hello","body":"Body"}
                                """))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.message").value("The email provider did not accept the message."));
    }

    @Test
    void postSendEmailMapsBrevoPersistenceFailureWithoutSmtpWording() throws Exception {
        when(emailSendingService.sendAndSave(any()))
                .thenThrow(new EmailPersistenceException("Brevo", new RuntimeException("db")));

        mockMvc.perform(post("/api/emails/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"recipient":"recipient@example.com","subject":"Hello","body":"Body"}
                                """))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value(containsString("accepted by Brevo")))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.not(containsString("SMTP"))));
    }

    @Test
    void getEmailByIdRejectsNonNumericIdWithUniformError() throws Exception {
        mockMvc.perform(get("/api/emails/not-a-number"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid value for 'id'."));

        verifyNoInteractions(emailService);
    }

    private static Email emailSaved(Long id, EmailStatus status) {
        Email email = new Email();
        email.setId(id);
        email.setRecipient("recipient@example.com");
        email.setSubject("Hello");
        email.setBody("Body");
        email.setStatus(status.name());
        return email;
    }
}
