package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.config.SessionProperties;
import com.bbangsil.clubsignup.domain.authsession.AuthSession;
import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SessionService {

    private final AuthSessionRepository authSessionRepository;
    private final SessionTokenHasher tokenHasher;
    private final SessionProperties sessionProperties;

    public record SessionPrincipal(Long memberId, MemberRole role, boolean mustChangePin) {
    }

    public record SessionResolution(
            SessionPrincipal principal, boolean eligible, boolean cookieRefreshNeeded, LocalDateTime newExpiresAt) {
    }

    @Transactional
    public Optional<SessionResolution> resolve(String rawToken, LocalDateTime now) {
        String tokenHash = tokenHasher.hash(rawToken);
        Optional<AuthSession> sessionOpt = authSessionRepository.findWithMemberByTokenHash(tokenHash);
        if (sessionOpt.isEmpty()) {
            return Optional.empty();
        }

        AuthSession session = sessionOpt.get();
        if (session.isExpired(now)) {
            return Optional.empty();
        }

        Member member = session.getMember();
        boolean eligible = member.canLogIn(now);

        Duration ttl = Duration.ofDays(sessionProperties.getTtlDays());
        Duration slideThreshold = Duration.ofHours(sessionProperties.getSlideThresholdHours());
        boolean cookieRefreshNeeded = session.needsSlide(now, slideThreshold);
        if (cookieRefreshNeeded) {
            session.slide(now, ttl);
        }

        SessionPrincipal principal = new SessionPrincipal(member.getId(), member.getRole(), member.isMustChangePin());
        return Optional.of(new SessionResolution(principal, eligible, cookieRefreshNeeded, session.getExpiresAt()));
    }
}
