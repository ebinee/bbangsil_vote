package com.bbangsil.clubsignup.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.service.AdminBootstrapService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class AdminBootstrapServiceTest {

    @Autowired
    private AdminBootstrapService adminBootstrapService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private TermRepository termRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void demoteExistingAdmins() {
        // 다른 테스트/로컬 데이터에 ADMIN이 남아 있어도 "관리자 없음" 상태에서 시작한다(트랜잭션 롤백됨).
        memberRepository.findAll().stream()
                .filter(m -> m.getRole() == MemberRole.ADMIN)
                .forEach(m -> m.applyAdminUpdate(null, null, null, MemberRole.MEMBER, false));
    }

    @Test
    void createsAdminWithCurrentTerm_andCanLogIn() {
        Term term = termRepository.save(
                new Term("boot-term", LocalDate.now().minusDays(1), LocalDate.now().plusMonths(1)));

        adminBootstrapService.bootstrap("운영진", "boot-1001", "4321");

        Member admin = memberRepository.findByStudentId("boot-1001").orElseThrow();
        assertThat(admin.getRole()).isEqualTo(MemberRole.ADMIN);
        assertThat(admin.getTerm().getId()).isEqualTo(term.getId());
        assertThat(passwordEncoder.matches("4321", admin.getPinHash())).isTrue();
        assertThat(admin.canLogIn(LocalDateTime.now())).isTrue();
    }

    @Test
    void doesNothingWhenAdminAlreadyExists() {
        adminBootstrapService.bootstrap("운영진", "boot-1002", "4321");

        adminBootstrapService.bootstrap("다른사람", "boot-1003", "9999");

        assertThat(memberRepository.findByStudentId("boot-1003")).isEmpty();
    }

    @Test
    void rejectsInvalidPin() {
        assertThatThrownBy(() -> adminBootstrapService.bootstrap("운영진", "boot-1004", "12"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
