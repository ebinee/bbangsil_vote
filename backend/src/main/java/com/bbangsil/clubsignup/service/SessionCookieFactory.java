package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.config.SessionProperties;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SessionCookieFactory {

    private final SessionProperties sessionProperties;

    public ResponseCookie build(String rawToken, Duration maxAge) {
        return baseBuilder(rawToken).maxAge(maxAge).build();
    }

    public ResponseCookie buildExpired() {
        return baseBuilder("").maxAge(Duration.ZERO).build();
    }

    private ResponseCookie.ResponseCookieBuilder baseBuilder(String value) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(sessionProperties.getCookieName(), value)
                .httpOnly(true)
                .path("/")
                .secure(sessionProperties.isCrossSite());
        return builder.sameSite(sessionProperties.isCrossSite() ? "None" : "Lax");
    }
}
