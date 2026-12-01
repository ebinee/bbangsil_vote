package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.config.SessionProperties;
import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.authsession.AuthSession;
import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.dto.LoginRequest;
import com.bbangsil.clubsignup.dto.LoginResponse;
import com.bbangsil.clubsignup.exception.AccountLockedException;
import com.bbangsil.clubsignup.exception.AccountNotEligibleException;
import com.bbangsil.clubsignup.exception.InvalidCredentialsException;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final int PIN_FAILURE_THRESHOLD = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(10);

    private final MemberRepository memberRepository;
    private final AuthSessionRepository authSessionRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final SessionTokenHasher tokenHasher;
    private final SessionProperties sessionProperties;
    private final DefaultPinPolicy defaultPinPolicy;
    private final Clock clock;

    public record LoginResult(String rawToken, Duration ttl, LoginResponse response) {
    }

    // 실패 횟수/잠금/LOGIN_FAILED 감사로그는 예외를 던진 뒤에도 커밋돼야 한다.
    // noRollbackFor가 없으면 예외와 함께 롤백돼서 5회 잠금이 운영에서 절대 걸리지 않는다.
    @Transactional(
            isolation = Isolation.READ_COMMITTED,
            noRollbackFor = {
                InvalidCredentialsException.class, AccountLockedException.class, AccountNotEligibleException.class
            })
    public LoginResult login(LoginRequest request) {
        LocalDateTime now = LocalDateTime.now(clock);
        Member member = memberRepository
                .findByStudentIdForUpdate(request.studentId())
                .orElseThrow(InvalidCredentialsException::new);

        if (member.isLocked(now)) {
            throw new AccountLockedException();
        }

        if (!passwordEncoder.matches(request.pin(), member.getPinHash())) {
            member.recordFailedPinAttempt(now, PIN_FAILURE_THRESHOLD, LOCK_DURATION);
            auditLogRepository.save(AuditLog.of(member, "LOGIN_FAILED", "member:" + member.getStudentId()));
            throw new InvalidCredentialsException();
        }

        if (!member.canLogIn(now)) {
            member.resetFailedAttempts();
            throw new AccountNotEligibleException();
        }

        member.resetFailedAttempts();
        // 학번 뒤 4자리(초기 PIN)로 들어왔으면 학번만 아는 누구나 들어올 수 있는 상태다 — PIN 변경 전까지
        // 다른 API를 막는다. 플래그 없이 시작한 기존 회원도 여기서 걸러진다.
        if (defaultPinPolicy.isDefaultPin(member.getStudentId(), request.pin())) {
            member.requirePinChange();
        }

        String rawToken = tokenHasher.generateRawToken();
        String tokenHash = tokenHasher.hash(rawToken);
        Duration ttl = Duration.ofDays(sessionProperties.getTtlDays());
        authSessionRepository.save(new AuthSession(member, tokenHash, now, ttl));
        auditLogRepository.save(AuditLog.of(member, "LOGIN_SUCCESS", "member:" + member.getStudentId()));

        return new LoginResult(rawToken, ttl, new LoginResponse(
                member.getId(), member.getName(), member.getRole(), member.isMustChangePin()));
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null) {
            return;
        }
        String tokenHash = tokenHasher.hash(rawToken);
        authSessionRepository.findWithMemberByTokenHash(tokenHash).ifPresent(session -> {
            auditLogRepository.save(
                    AuditLog.of(session.getMember(), "LOGOUT", "member:" + session.getMember().getStudentId()));
            authSessionRepository.delete(session);
        });
    }
}
