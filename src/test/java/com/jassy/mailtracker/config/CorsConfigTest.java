package com.jassy.mailtracker.config;

import org.junit.jupiter.api.Test;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

import java.lang.reflect.Method;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class CorsConfigTest {

    private static final String EXTENSION_ORIGIN = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";

    @SuppressWarnings("unchecked")
    private CorsConfiguration apiCorsConfiguration(String allowedOrigins) throws Exception {
        CorsConfig config = new CorsConfig(allowedOrigins);
        CorsRegistry registry = new CorsRegistry();
        config.addCorsMappings(registry);

        Method getter = CorsRegistry.class.getDeclaredMethod("getCorsConfigurations");
        getter.setAccessible(true);
        Map<String, CorsConfiguration> mappings = (Map<String, CorsConfiguration>) getter.invoke(registry);
        return mappings.get("/api/**");
    }

    @Test
    void allowsChromeExtensionOriginForApi() throws Exception {
        CorsConfiguration config = apiCorsConfiguration(
                "http://localhost:*,http://127.0.0.1:*,chrome-extension://*");

        assertThat(config).isNotNull();
        assertThat(config.checkOrigin(EXTENSION_ORIGIN)).isEqualTo(EXTENSION_ORIGIN);
        assertThat(config.checkOrigin("http://localhost:5500")).isEqualTo("http://localhost:5500");
        assertThat(config.checkOrigin("https://evil.example")).isNull();
    }
}
