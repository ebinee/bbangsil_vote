package com.bbangsil.clubsignup.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.dto.LoginRequest;
import com.bbangsil.clubsignup.dto.RegisterRequest;
import com.bbangsil.clubsignup.exception.AccountLockedException;
import com.bbangsil.clubsignup.exception.AccountNotEligibleException;
import com.bbangsil.clubsignup.exception.DuplicateStudentIdException;
import com.bbangsil.clubsignup.exception.InvalidCredentialsException;
import com.bbangsil.clubsignup.service.AuthService;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class AuthServiceTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private TermRepository termRepository;

    @Autowired
    private AuthSessionRepository authSessionRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Member memberWithPin(String studentId, String pin, Term term) {
        return memberRepository.save(
                new Member("회원-" + studentId, studentId, passwordEncoder.encode(pin), MemberRole.MEMBER, term));
    }

    private Term currentTerm() {
        return termRepository.save(new Term("2026-2", LocalDate.now().minusDays(1), LocalDate.now().plusMonths(1)));
    }

    @Test
    void register_success_andRejectsDuplicateStudentId() {
        authService.register(new RegisterRequest("홍길동", "auth-1001", "1234"));

        Member saved = memberRepository.findByStudentId("auth-1001").orElseThrow();
        assertThat(saved.getTerm()).isNull();
        assertThat(passwordEncoder.matches("1234", saved.getPinHash())).isTrue();

        assertThatThrownBy(() -> authService.register(new RegisterRequest("다른이름", "auth-1001", "5678")))
                .isInstanceOf(DuplicateStudentIdException.class);
    }

    @Test
    void login_memberNotFound_throwsGenericInvalidCredentials() {
        assertThatThrownBy(() -> authService.login(new LoginRequest("no-such-id", "1234")))
                .isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void login_locked_rejectsWithoutCheckingPin() {
        Member member = memberWithPin("auth-1002", "1234", currentTerm());
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> authService.login(new LoginRequest("auth-1002", "wrong")))
                    .isInstanceOfAny(InvalidCredentialsException.class, AccountLockedException.class);
        }

        Member locked = memberRepository.findById(member.getId()).orElseThrow();
        assertThat(locked.getLockedUntil()).isNotNull();

        assertThatThrownBy(() -> authService.login(new LoginRequest("auth-1002", "1234")))
                .isInstanceOf(AccountLockedException.class);
    }

    @Test
    void login_wrongPin_incrementsAttempts() {
        memberWithPin("auth-1003", "1234", currentTerm());

        assertThatThrownBy(() -> authService.login(new LoginRequest("auth-1003", "0000")))
                .isInstanceOf(InvalidCredentialsException.class);

        Member after = memberRepository.findByStudentId("auth-1003").orElseThrow();
        assertThat(after.getFailedPinAttempts()).isEqualTo(1);
        assertThat(after.getLockedUntil()).isNull();
    }

    @Test
    void login_correctPinButNoTerm_resetsCounterAndRejects() {
        Member member = memberWithPin("auth-1004", "1234", null);
        member.recordFailedPinAttempt(LocalDateTime.now(), 5, Duration.ofMinutes(10));
        memberRepository.save(member);

        assertThatThrownBy(() -> authService.login(new LoginRequest("auth-1004", "1234")))
                .isInstanceOf(AccountNotEligibleException.class);

        Member after = memberRepository.findByStudentId("auth-1004").orElseThrow();
        assertThat(after.getFailedPinAttempts()).isZero();
    }

    @Test
    void login_success_resetsCounterAndCreatesSession() {
        memberWithPin("auth-1005", "1234", currentTerm());

        AuthService.LoginResult result = authService.login(new LoginRequest("auth-1005", "1234"));

        assertThat(result.rawToken()).isNotBlank();
        assertThat(result.response().name()).isEqualTo("회원-auth-1005");
        Member after = memberRepository.findByStudentId("auth-1005").orElseThrow();
        assertThat(after.getFailedPinAttempts()).isZero();
        assertThat(authSessionRepository.count()).isGreaterThan(0);
    }
}
