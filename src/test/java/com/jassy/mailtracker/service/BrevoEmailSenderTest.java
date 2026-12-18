package com.jassy.mailtracker.service;

import com.jassy.mailtracker.exception.EmailNotConfiguredException;
import com.jassy.mailtracker.exception.EmailSendException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BrevoEmailSenderTest {

    @Test
    void missingConfigurationFailsFast() {
        BrevoEmailSender sender = new BrevoEmailSender(
                "", "from@example.com", "MailTracker", "http://127.0.0.1:1/send", 500, 500);

        assertThatThrownBy(() -> sender.send("recipient@example.com", "Subject", "Body"))
                .isInstanceOf(EmailNotConfiguredException.class);
    }

    @Test
    void unauthorizedResponseMapsToProviderAuthenticationFailure() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/send", exchange -> {
            exchange.sendResponseHeaders(401, -1);
            exchange.close();
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/send";
            BrevoEmailSender sender = new BrevoEmailSender(
                    "test-api-key", "from@example.com", "MailTracker", url, 1000, 1000);

            assertThatThrownBy(() -> sender.send("recipient@example.com", "Subject", "Body"))
                    .isInstanceOf(EmailSendException.class)
                    .hasMessage("Email provider authentication failed. Verify BREVO_API_KEY and MAIL_FROM.")
                    .hasMessageNotContaining("test-api-key");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void providerErrorResponseMapsToRejectedFailure() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/send", exchange -> {
            exchange.sendResponseHeaders(500, -1);
            exchange.close();
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/send";
            BrevoEmailSender sender = new BrevoEmailSender(
                    "test-api-key", "from@example.com", "MailTracker", url, 1000, 1000);

            assertThatThrownBy(() -> sender.send("recipient@example.com", "Subject", "Body"))
                    .isInstanceOf(EmailSendException.class)
                    .hasMessage("The email provider did not accept the message.")
                    .hasMessageNotContaining("test-api-key");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void responseReadTimeoutIsEnforced() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        ExecutorService executor = Executors.newSingleThreadExecutor(runnable -> {
            Thread thread = new Thread(runnable);
            thread.setDaemon(true);
            return thread;
        });
        server.setExecutor(executor);
        server.createContext("/send", exchange -> {
            try {
                Thread.sleep(3000);
                exchange.sendResponseHeaders(200, -1);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
            } catch (IOException ignored) {
                // Client timed out and closed the connection.
            } finally {
                exchange.close();
            }
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/send";
            BrevoEmailSender sender = new BrevoEmailSender(
                    "test-api-key", "from@example.com", "MailTracker", url, 1000, 200);

            long started = System.nanoTime();
            assertThatThrownBy(() -> sender.send("recipient@example.com", "Subject", "Body"))
                    .isInstanceOf(EmailSendException.class)
                    .hasMessageNotContaining("test-api-key");
            long elapsedMs = (System.nanoTime() - started) / 1_000_000;

            assertThat(elapsedMs).isLessThan(2500);
        } finally {
            server.stop(0);
            executor.shutdownNow();
        }
    }
}
