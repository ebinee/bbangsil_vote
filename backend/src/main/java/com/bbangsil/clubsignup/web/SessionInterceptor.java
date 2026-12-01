package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.config.SessionProperties;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.exception.AccountNotEligibleException;
import com.bbangsil.clubsignup.exception.ForbiddenException;
import com.bbangsil.clubsignup.exception.PinChangeRequiredException;
import com.bbangsil.clubsignup.exception.UnauthenticatedException;
import com.bbangsil.clubsignup.service.SessionCookieFactory;
import com.bbangsil.clubsignup.service.SessionService;
import com.bbangsil.clubsignup.service.SessionService.SessionResolution;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseCookie;
import org.springframework.lang.NonNull;
import org.springframework.web.servlet.HandlerInterceptor;

@RequiredArgsConstructor
public class SessionInterceptor implements HandlerInterceptor {

    public static final String PRINCIPAL_ATTRIBUTE = "sessionPrincipal";

    private static final String ADMIN_PATH_PREFIX = "/admin/";

    private final SessionService sessionService;
    private final SessionCookieFactory cookieFactory;
    private final SessionProperties sessionProperties;
    private final Clock clock;

    @Override
    public boolean preHandle(
            @NonNull HttpServletRequest request, @NonNull HttpServletResponse response, @NonNull Object handler) {
        if (HttpMethod.OPTIONS.matches(request.getMethod())) {
            return true;
        }

        String rawToken = readCookie(request).orElseThrow(UnauthenticatedException::new);
        SessionResolution resolution =
                sessionService.resolve(rawToken, LocalDateTime.now(clock)).orElseThrow(UnauthenticatedException::new);

        if (!resolution.eligible()) {
            throw new AccountNotEligibleException();
        }

        if (resolution.principal().mustChangePin() && !isAllowedBeforePinChange(request)) {
            throw new PinChangeRequiredException();
        }

        if (request.getRequestURI().startsWith(ADMIN_PATH_PREFIX) && resolution.principal().role() != MemberRole.ADMIN) {
            throw new ForbiddenException();
        }

        if (resolution.cookieRefreshNeeded()) {
            ResponseCookie refreshed = cookieFactory.build(rawToken, Duration.ofDays(sessionProperties.getTtlDays()));
            response.addHeader(HttpHeaders.SET_COOKIE, refreshed.toString());
        }

        request.setAttribute(PRINCIPAL_ATTRIBUTE, resolution.principal());
        return true;
    }

    // 초기 PIN 상태에서 허용하는 것: 내 정보 조회(프론트가 변경 화면으로 보낼지 판단)와 PIN 변경뿐.
    // 로그아웃은 인터셉터 대상에서 이미 빠져 있다. UI만 막으면 쿠키로 API를 직접 부를 수 있어서 서버에서 막는다.
    private boolean isAllowedBeforePinChange(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String method = request.getMethod();
        return (HttpMethod.GET.matches(method) && uri.equals("/auth/me"))
                || (HttpMethod.PATCH.matches(method) && uri.equals("/account/pin"));
    }

    private Optional<String> readCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        for (Cookie cookie : cookies) {
            if (cookie.getName().equals(sessionProperties.getCookieName())) {
                return Optional.of(cookie.getValue());
            }
        }
        return Optional.empty();
    }
}
