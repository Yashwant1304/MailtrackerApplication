package com.jassy.mailtracker.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS for the standalone dashboard.
 *
 * The dashboard is served from a different origin than the API, so the browser
 * needs explicit permission. Only /api/** is exposed; the future tracking pixel
 * endpoint must stay open to any origin because it is loaded as an image.
 *
 * Configure with mailtracker.cors.allowed-origins (comma separated, wildcard
 * ports supported, e.g. "http://localhost:*").
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final String[] allowedOriginPatterns;

    public CorsConfig(
            @Value("${mailtracker.cors.allowed-origins:http://localhost:*,http://127.0.0.1:*,chrome-extension://*}")
            String allowedOrigins) {
        this.allowedOriginPatterns = allowedOrigins.split("\\s*,\\s*");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns(allowedOriginPatterns)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .maxAge(3600);
    }
}
