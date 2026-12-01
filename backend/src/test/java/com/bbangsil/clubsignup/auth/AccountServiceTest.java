package com.bbangsil.clubsignup.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.authsession.AuthSession;
import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.dto.MeResponse;
import com.bbangsil.clubsignup.exception.AccountLockedException;
import com.bbangsil.clubsignup.exception.IncorrectPinException;
import com.bbangsil.clubsignup.service.AccountService;
import com.bbangsil.clubsignup.service.SessionTokenHasher;
import java.time.Duration;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class AccountServiceTest {

    @Autowired
    private AccountService accountService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private AuthSessionRepository authSessionRepository;

    @Autowired
    private SessionTokenHasher tokenHasher;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Member member(String studentId, String pin) {
        return memberRepository.save(
                new Member("원래이름", studentId, passwordEncoder.encode(pin), MemberRole.MEMBER, null));
    }

    private String sessionFor(Member member) {
        String raw = tokenHasher.generateRawToken();
        authSessionRepository.save(
                new AuthSession(member, tokenHasher.hash(raw), LocalDateTime.now(), Duration.ofDays(90)));
        return raw;
    }

    @Test
    void changeEmoji_trimsAndReturnsUpdatedProfile() {
        Member m = member("acct-1001", "1234");

        MeResponse res = accountService.changeEmoji(m.getId(), "  🥐  ");

        assertThat(res.emoji()).isEqualTo("🥐");
        assertThat(memberRepository.findById(m.getId()).orElseThrow().getDisplayEmoji()).isEqualTo("🥐");
    }

    @Test
    void displayEmoji_defaultsToBreadWhenUnset() {
        Member m = member("acct-1004", "1234");

        assertThat(memberRepository.findById(m.getId()).orElseThrow().getDisplayEmoji()).isEqualTo(Member.DEFAULT_EMOJI);
    }

    @Test
    void changePin_success_keepsCurrentSession_andLogsOutOtherDevices() {
        Member m = member("acct-1002", "1234");
        String current = sessionFor(m);
        String other = sessionFor(m);

        accountService.changePin(m.getId(), current, "1234", "5678");

        Member updated = memberRepository.findById(m.getId()).orElseThrow();
        assertThat(passwordEncoder.matches("5678", updated.getPinHash())).isTrue();
        assertThat(authSessionRepository.findByTokenHash(tokenHasher.hash(current))).isPresent();
        assertThat(authSessionRepository.findByTokenHash(tokenHasher.hash(other))).isEmpty();
    }

    @Test
    void changePin_wrongCurrentPin_rejected_andLocksAfterFiveFailures() {
        Member m = member("acct-1003", "1234");
        String current = sessionFor(m);

        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> accountService.changePin(m.getId(), current, "0000", "5678"))
                    .isInstanceOf(IncorrectPinException.class);
        }
        assertThatThrownBy(() -> accountService.changePin(m.getId(), current, "1234", "5678"))
                .isInstanceOf(AccountLockedException.class);
        assertThat(passwordEncoder.matches("1234", memberRepository.findById(m.getId()).orElseThrow().getPinHash()))
                .isTrue();
    }
}
