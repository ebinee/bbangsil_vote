package com.bbangsil.clubsignup.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.bbangsil.clubsignup.config.SessionProperties;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import jakarta.servlet.http.Cookie;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

/** 초기 PIN 강제 변경과 IP별 로그인 실패 제한. 테스트 설정은 max-failures=3. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class LoginSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private TermRepository termRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private SessionProperties sessionProperties;

    private void saveMember(String studentId, String pin, MemberRole role) {
        Term term = termRepository.save(new Term("2026-2", LocalDate.now().minusDays(1), LocalDate.now().plusMonths(1)));
        memberRepository.save(new Member("회원-" + studentId, studentId, passwordEncoder.encode(pin), role, term));
    }

    private MvcResult login(String studentId, String pin, String ip) throws Exception {
        return mockMvc.perform(post("/auth/login")
                        .header("X-Forwarded-For", ip)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":\"" + studentId + "\",\"pin\":\"" + pin + "\"}"))
                .andReturn();
    }

    private Cookie sessionCookie(MvcResult loginResult) {
        return loginResult.getResponse().getCookie(sessionProperties.getCookieName());
    }

    @Test
    void loginWithDefaultPin_blocksEverythingExceptMeAndPinChange_untilChanged() throws Exception {
        saveMember("20265678", "5678", MemberRole.MEMBER);

        MvcResult result = login("20265678", "5678", "10.0.0.1");
        mockMvc.perform(get("/auth/me").cookie(sessionCookie(result)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePin").value(true));
        Cookie cookie = sessionCookie(result);

        mockMvc.perform(get("/polls").cookie(cookie)).andExpect(status().isForbidden());

        // 새 PIN으로 학번 뒷자리는 다시 못 쓴다.
        mockMvc.perform(patch("/account/pin").cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPin\":\"5678\",\"newPin\":\"5678\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/account/pin").cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPin\":\"5678\",\"newPin\":\"2468\"}"))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/polls").cookie(cookie)).andExpect(status().isOk());
        mockMvc.perform(get("/auth/me").cookie(cookie)).andExpect(jsonPath("$.mustChangePin").value(false));
    }

    @Test
    void loginWithOwnPin_isNotForcedToChange() throws Exception {
        saveMember("20261111", "2468", MemberRole.MEMBER);

        MvcResult result = login("20261111", "2468", "10.0.0.2");
        mockMvc.perform(get("/polls").cookie(sessionCookie(result))).andExpect(status().isOk());
    }

    @Test
    void repeatedFailuresFromOneIp_blockThatIpOnly_untilAdminUnblocks() throws Exception {
        saveMember("20262222", "2468", MemberRole.MEMBER);
        saveMember("20263333", "1357", MemberRole.ADMIN);
        String attackerIp = "203.0.113.7";

        for (int i = 0; i < 3; i++) {
            login("no-such-" + i, "0000", attackerIp);
        }
        // 차단되면 맞는 PIN이어도 막힌다.
        mockMvc.perform(post("/auth/login")
                        .header("X-Forwarded-For", attackerIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":\"20262222\",\"pin\":\"2468\"}"))
                .andExpect(status().isTooManyRequests());

        // 다른 IP는 영향 없음. 앞쪽 XFF 값을 위조해도 마지막 값(프록시가 붙인 IP)으로 판단한다.
        MvcResult admin = login("20263333", "1357", attackerIp + ", 198.51.100.9");
        mockMvc.perform(get("/admin/login-blocks").cookie(sessionCookie(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.ip == '" + attackerIp + "')].blockedUntil").isNotEmpty());

        mockMvc.perform(delete("/admin/login-blocks").param("ip", attackerIp).cookie(sessionCookie(admin)))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/auth/login")
                        .header("X-Forwarded-For", attackerIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":\"20262222\",\"pin\":\"2468\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void spoofedLeadingForwardedFor_doesNotEscapeBlock() throws Exception {
        String attackerIp = "203.0.113.50";
        for (int i = 0; i < 3; i++) {
            login("no-such-" + i, "0000", "1.1.1." + i + ", " + attackerIp);
        }
        mockMvc.perform(post("/auth/login")
                        .header("X-Forwarded-For", "9.9.9.9, " + attackerIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":\"x\",\"pin\":\"0000\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
