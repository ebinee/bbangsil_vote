package com.bbangsil.clubsignup.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.bbangsil.clubsignup.config.SessionProperties;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.dto.LoginRequest;
import com.bbangsil.clubsignup.service.AuthService;
import jakarta.servlet.http.Cookie;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SessionInterceptorTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuthService authService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private TermRepository termRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private SessionProperties sessionProperties;

    private Term currentTerm() {
        return termRepository.save(new Term("2026-2", LocalDate.now().minusDays(1), LocalDate.now().plusMonths(1)));
    }

    private String loginAndGetRawToken(String studentId, String pin, MemberRole role) {
        Term term = currentTerm();
        memberRepository.save(new Member("회원-" + studentId, studentId, passwordEncoder.encode(pin), role, term));
        return authService.login(new LoginRequest(studentId, pin)).rawToken();
    }

    @Test
    void protectedEndpoint_withoutCookie_returns401() throws Exception {
        mockMvc.perform(get("/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void protectedEndpoint_withValidCookie_returns200() throws Exception {
        String token = loginAndGetRawToken("itc-1001", "1234", MemberRole.MEMBER);

        mockMvc.perform(get("/auth/me").cookie(new Cookie(sessionProperties.getCookieName(), token)))
                .andExpect(status().isOk());
    }

    @Test
    void adminEndpoint_nonAdmin_returns403() throws Exception {
        String token = loginAndGetRawToken("itc-1002", "1234", MemberRole.MEMBER);

        mockMvc.perform(get("/admin/members").cookie(new Cookie(sessionProperties.getCookieName(), token)))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminEndpoint_admin_returns200() throws Exception {
        String token = loginAndGetRawToken("itc-1003", "1234", MemberRole.ADMIN);

        mockMvc.perform(get("/admin/members").cookie(new Cookie(sessionProperties.getCookieName(), token)))
                .andExpect(status().isOk());
    }

    @Test
    void optionsPreflight_toAdminPath_isNotBlockedByInterceptor() throws Exception {
        mockMvc.perform(options("/admin/members")
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk());
    }

    @Test
    void unmappedPath_withoutCookie_returns404NotHijackedAs401() throws Exception {
        // 인터셉터가 전역 와일드카드(/**)로 걸려 있어, 매핑 자체가 없는 경로나 /error 포워드까지
        // 가로채서 401로 덮어써 버리는 회귀가 있었다(정적 리소스 핸들러/에러 디스패치 제외 처리 확인용).
        mockMvc.perform(get("/no-such-endpoint")).andExpect(status().isNotFound());
    }

    @Test
    void methodMismatch_withoutCookie_returns405NotHijackedAs401() throws Exception {
        mockMvc.perform(get("/auth/login")).andExpect(status().isMethodNotAllowed());
    }
}
