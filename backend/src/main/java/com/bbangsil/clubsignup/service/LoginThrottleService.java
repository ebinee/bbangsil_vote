package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.dto.LoginBlockResponse;
import com.bbangsil.clubsignup.exception.LoginBlockedException;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * IP별 로그인 실패 제한. 계정별 5회 잠금(AuthService)은 "흔한 PIN 하나를 여러 학번에 돌려보는" 공격을
 * 못 막기 때문에, 같은 IP에서 실패가 몰리면 그 IP의 로그인 자체를 잠시 막는다.
 *
 * <p>동아리방/학교 와이파이처럼 회원 여럿이 한 IP를 공유할 수 있어서, 관리자가 화면에서 바로 풀 수
 * 있게 했다. 상태는 메모리에만 둔다 — 백엔드 인스턴스가 하나라 충분하고, 재배포되면 초기화된다
 * (그 경우 차단이 풀리는 쪽이라 회원이 갇히는 일은 없다).
 */
@Slf4j
@Service
public class LoginThrottleService {

    private final AuditLogRepository auditLogRepository;
    private final MemberRepository memberRepository;
    private final Clock clock;
    private final int maxFailures;
    private final Duration window;
    private final Duration blockDuration;

    private final Map<String, Entry> entries = new HashMap<>();

    private static final class Entry {
        private final Deque<LocalDateTime> failures = new ArrayDeque<>();
        private LocalDateTime blockedUntil;
    }

    public LoginThrottleService(
            AuditLogRepository auditLogRepository,
            MemberRepository memberRepository,
            Clock clock,
            @Value("${app.login-throttle.max-failures:20}") int maxFailures,
            @Value("${app.login-throttle.window-minutes:15}") long windowMinutes,
            @Value("${app.login-throttle.block-minutes:60}") long blockMinutes) {
        this.auditLogRepository = auditLogRepository;
        this.memberRepository = memberRepository;
        this.clock = clock;
        this.maxFailures = maxFailures;
        this.window = Duration.ofMinutes(windowMinutes);
        this.blockDuration = Duration.ofMinutes(blockMinutes);
    }

    /** 차단된 IP면 예외. 로그인 처리(PIN 해시 비교) 전에 부른다. */
    public synchronized void checkAllowed(String ip) {
        LocalDateTime now = LocalDateTime.now(clock);
        Entry entry = entries.get(ip);
        if (entry != null && entry.blockedUntil != null && now.isBefore(entry.blockedUntil)) {
            throw new LoginBlockedException();
        }
    }

    /** 학번/PIN이 틀린 로그인 실패를 기록한다. 기준을 넘으면 그 IP를 차단한다. */
    public void recordFailure(String ip) {
        boolean newlyBlocked;
        synchronized (this) {
            LocalDateTime now = LocalDateTime.now(clock);
            pruneExpired(now);
            Entry entry = entries.computeIfAbsent(ip, key -> new Entry());
            entry.failures.addLast(now);
            newlyBlocked = entry.failures.size() >= maxFailures;
            if (newlyBlocked) {
                entry.blockedUntil = now.plus(blockDuration);
                entry.failures.clear();
            }
        }
        if (newlyBlocked) {
            log.warn("로그인 실패 {}회로 IP {} 를 {}분간 차단합니다", maxFailures, ip, blockDuration.toMinutes());
            auditLogRepository.save(AuditLog.of(null, "LOGIN_IP_BLOCKED", "ip:" + ip));
        }
    }

    /** 관리자 화면용: 차단 중이거나 최근 실패가 있는 IP 목록(차단 중인 것 먼저). */
    public synchronized List<LoginBlockResponse> list() {
        LocalDateTime now = LocalDateTime.now(clock);
        pruneExpired(now);
        return entries.entrySet().stream()
                .map(e -> new LoginBlockResponse(e.getKey(), e.getValue().failures.size(), e.getValue().blockedUntil))
                .sorted(Comparator.comparing((LoginBlockResponse r) -> r.blockedUntil() == null)
                        .thenComparing(LoginBlockResponse::recentFailures, Comparator.reverseOrder()))
                .toList();
    }

    /** 관리자가 IP 차단(과 실패 기록)을 푼다. 없던 IP면 아무것도 안 하고 false. */
    public boolean unblock(String ip, Long actorId) {
        Entry removed;
        synchronized (this) {
            removed = entries.remove(ip);
        }
        if (removed == null) {
            return false;
        }
        auditLogRepository.save(AuditLog.of(memberRepository.getReferenceById(actorId), "LOGIN_IP_UNBLOCKED", "ip:" + ip));
        return true;
    }

    // 창 밖으로 나간 실패 기록과 끝난 차단을 지운다. 회원 수 규모에선 매번 전체를 돌아도 충분히 싸다.
    private void pruneExpired(LocalDateTime now) {
        LocalDateTime cutoff = now.minus(window);
        entries.values().removeIf(entry -> {
            while (!entry.failures.isEmpty() && !entry.failures.peekFirst().isAfter(cutoff)) {
                entry.failures.pollFirst();
            }
            if (entry.blockedUntil != null && !now.isBefore(entry.blockedUntil)) {
                entry.blockedUntil = null;
            }
            return entry.failures.isEmpty() && entry.blockedUntil == null;
        });
    }
}
