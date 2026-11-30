package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.config.SessionProperties;
import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.authsession.AuthSession;
import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.dto.LoginRequest;
import com.bbangsil.clubsignup.dto.LoginResponse;
import com.bbangsil.clubsignup.dto.RegisterRequest;
import com.bbangsil.clubsignup.exception.AccountLockedException;
import com.bbangsil.clubsignup.exception.AccountNotEligibleException;
import com.bbangsil.clubsignup.exception.DuplicateStudentIdException;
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
    private final Clock clock;

    public record LoginResult(String rawToken, Duration ttl, LoginResponse response) {
    }

    @Transactional
    public void register(RegisterRequest request) {
        if (memberRepository.findByStudentId(request.studentId()).isPresent()) {
            throw new DuplicateStudentIdException(request.studentId());
        }
        Member member = new Member(
                request.name(), request.studentId(), passwordEncoder.encode(request.pin()), MemberRole.MEMBER, null);
        memberRepository.save(member);
        auditLogRepository.save(AuditLog.of(member, "REGISTER", "member:" + request.studentId()));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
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

        String rawToken = tokenHasher.generateRawToken();
        String tokenHash = tokenHasher.hash(rawToken);
        Duration ttl = Duration.ofDays(sessionProperties.getTtlDays());
        authSessionRepository.save(new AuthSession(member, tokenHash, now, ttl));
        auditLogRepository.save(AuditLog.of(member, "LOGIN_SUCCESS", "member:" + member.getStudentId()));

        return new LoginResult(rawToken, ttl, new LoginResponse(member.getId(), member.getName(), member.getRole()));
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null) {
            return;
        }
        String tokenHash = tokenHasher.hash(rawToken);
        authSessionRepository.findByTokenHash(tokenHash).ifPresent(session -> {
            auditLogRepository.save(
                    AuditLog.of(session.getMember(), "LOGOUT", "member:" + session.getMember().getStudentId()));
            authSessionRepository.delete(session);
        });
    }
}
