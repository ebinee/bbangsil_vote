package com.bbangsil.clubsignup.config;

import com.bbangsil.clubsignup.service.SessionCookieFactory;
import com.bbangsil.clubsignup.service.SessionService;
import com.bbangsil.clubsignup.web.SessionInterceptor;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final SessionService sessionService;
    private final SessionCookieFactory sessionCookieFactory;
    private final SessionProperties sessionProperties;
    private final Clock clock;
    private final String frontendOrigin;

    public WebConfig(
            SessionService sessionService,
            SessionCookieFactory sessionCookieFactory,
            SessionProperties sessionProperties,
            Clock clock,
            @Value("${app.cors.frontend-origin:http://localhost:3000}") String frontendOrigin) {
        this.sessionService = sessionService;
        this.sessionCookieFactory = sessionCookieFactory;
        this.sessionProperties = sessionProperties;
        this.clock = clock;
        this.frontendOrigin = frontendOrigin;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins(frontendOrigin)
                .allowedMethods("GET", "POST", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true);
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new SessionInterceptor(sessionService, sessionCookieFactory, sessionProperties, clock))
                .addPathPatterns("/**")
                .excludePathPatterns("/auth/register", "/auth/login", "/auth/logout", "/healthz", "/error");
    }
}
