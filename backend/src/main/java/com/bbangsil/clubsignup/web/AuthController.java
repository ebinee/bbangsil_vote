package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.dto.LoginRequest;
import com.bbangsil.clubsignup.dto.LoginResponse;
import com.bbangsil.clubsignup.dto.MeResponse;
import com.bbangsil.clubsignup.exception.InvalidCredentialsException;
import com.bbangsil.clubsignup.exception.MemberNotFoundException;
import com.bbangsil.clubsignup.service.AuthService;
import com.bbangsil.clubsignup.service.LoginThrottleService;
import com.bbangsil.clubsignup.service.SessionCookieFactory;
import com.bbangsil.clubsignup.service.SessionService.SessionPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;
    private final MemberRepository memberRepository;
    private final SessionCookieFactory cookieFactory;
    private final LoginThrottleService loginThrottleService;
    private final ClientIpResolver clientIpResolver;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        String clientIp = clientIpResolver.resolve(httpRequest);
        loginThrottleService.checkAllowed(clientIp);

        AuthService.LoginResult result;
        try {
            result = authService.login(request);
        } catch (InvalidCredentialsException ex) {
            // 학번/PIN 틀림만 센다. 잠긴 계정·학기 미배정 같은 실패는 추측 공격의 신호가 아니다.
            loginThrottleService.recordFailure(clientIp);
            throw ex;
        }
        ResponseCookie cookie = cookieFactory.build(result.rawToken(), result.ttl());
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie.toString()).body(result.response());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = "${app.session.cookie-name:csid}", required = false) String rawToken) {
        authService.logout(rawToken);
        ResponseCookie expired = cookieFactory.buildExpired();
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, expired.toString()).build();
    }

    @GetMapping("/me")
    public MeResponse me(@RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal) {
        Member member = memberRepository
                .findById(principal.memberId())
                .orElseThrow(() -> new MemberNotFoundException(principal.memberId()));
        return MeResponse.from(member);
    }
}
