package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.dto.MeResponse;
import com.bbangsil.clubsignup.exception.AccountLockedException;
import com.bbangsil.clubsignup.exception.IncorrectPinException;
import com.bbangsil.clubsignup.exception.MemberNotFoundException;
import com.bbangsil.clubsignup.exception.WeakPinException;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 본인 계정 설정(이름/PIN 변경). */
@Service
@RequiredArgsConstructor
public class AccountService {

    private static final int PIN_FAILURE_THRESHOLD = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(10);

    private final MemberRepository memberRepository;
    private final AuthSessionRepository authSessionRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final SessionTokenHasher tokenHasher;
    private final DefaultPinPolicy defaultPinPolicy;
    private final Clock clock;

    @Transactional
    public MeResponse changeEmoji(Long memberId, String newEmoji) {
        Member member = findMember(memberId);
        String oldEmoji = member.getDisplayEmoji();
        member.changeEmoji(newEmoji.trim());
        auditLogRepository.save(AuditLog.of(
                member,
                "EMOJI_CHANGED",
                "member:" + member.getStudentId() + " " + oldEmoji + " -> " + member.getDisplayEmoji()));
        return MeResponse.from(member);
    }

    /**
     * 현재 PIN 확인 후 변경. 틀리면 로그인과 같은 실패 카운트/잠금에 합산한다(세션 탈취 시 PIN 추측 방지).
     * 성공하면 지금 쓰는 세션을 뺀 나머지 기기의 세션은 모두 로그아웃시킨다.
     */
    @Transactional(noRollbackFor = {IncorrectPinException.class, AccountLockedException.class})
    public void changePin(Long memberId, String currentRawToken, String currentPin, String newPin) {
        LocalDateTime now = LocalDateTime.now(clock);
        Member member = findMember(memberId);

        if (member.isLocked(now)) {
            throw new AccountLockedException();
        }
        if (!passwordEncoder.matches(currentPin, member.getPinHash())) {
            member.recordFailedPinAttempt(now, PIN_FAILURE_THRESHOLD, LOCK_DURATION);
            auditLogRepository.save(AuditLog.of(member, "PIN_CHANGE_FAILED", "member:" + member.getStudentId()));
            throw new IncorrectPinException();
        }

        // 현재 PIN 확인이 끝난 뒤에 검사한다 — 먼저 하면 PIN을 모르는 사람도 학번 뒷자리 여부를 떠볼 수 있다.
        if (defaultPinPolicy.isDefaultPin(member.getStudentId(), newPin)) {
            throw new WeakPinException();
        }

        member.changePin(passwordEncoder.encode(newPin));
        authSessionRepository.deleteByMember_IdAndTokenHashNot(member.getId(), tokenHasher.hash(currentRawToken));
        auditLogRepository.save(AuditLog.of(member, "PIN_CHANGED", "member:" + member.getStudentId()));
    }

    private Member findMember(Long memberId) {
        return memberRepository.findById(memberId).orElseThrow(() -> new MemberNotFoundException(memberId));
    }
}
