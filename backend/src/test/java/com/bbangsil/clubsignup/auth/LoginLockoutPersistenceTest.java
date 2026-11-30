package com.bbangsil.clubsignup.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.dto.LoginRequest;
import com.bbangsil.clubsignup.exception.AccountLockedException;
import com.bbangsil.clubsignup.exception.InvalidCredentialsException;
import com.bbangsil.clubsignup.service.AuthService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * 테스트 트랜잭션 없이(운영과 같은 조건으로) 로그인 실패 카운트가 실제로 커밋되는지 확인한다.
 * 회귀: login()이 예외와 함께 롤백돼 실패 횟수가 저장되지 않아 5회 잠금이 운영에서 걸리지 않았다.
 */
@SpringBootTest
class LoginLockoutPersistenceTest {

    private static final String STUDENT_ID = "lock-persist-1";

    @Autowired
    private AuthService authService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @AfterEach
    void cleanUp() {
        memberRepository.findByStudentId(STUDENT_ID).ifPresent(m -> {
            auditLogRepository.deleteAll(auditLogRepository.findAll().stream()
                    .filter(log -> log.getActor() != null && m.getId().equals(log.getActor().getId()))
                    .toList());
            memberRepository.delete(m);
        });
    }

    @Test
    void failedAttemptsAreCommitted_andLockAfterFive() {
        memberRepository.save(new Member("잠금테스트", STUDENT_ID, passwordEncoder.encode("1234"), MemberRole.MEMBER, null));

        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> authService.login(new LoginRequest(STUDENT_ID, "0000")))
                    .isInstanceOf(InvalidCredentialsException.class);
        }

        Member reloaded = memberRepository.findByStudentId(STUDENT_ID).orElseThrow();
        assertThat(reloaded.getLockedUntil()).isNotNull();
        assertThatThrownBy(() -> authService.login(new LoginRequest(STUDENT_ID, "1234")))
                .isInstanceOf(AccountLockedException.class);
    }
}
