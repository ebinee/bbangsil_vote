package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 최초 관리자 계정 생성. 회원가입 API가 없으므로 첫 관리자는 이걸로만 만든다.
 * DB에 ADMIN이 한 명도 없을 때만 동작한다 — 이미 관리자가 있으면 아무것도 하지 않으므로
 * 환경변수를 실수로 남겨둬도 기존 계정/PIN을 덮어쓰지 않는다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminBootstrapService {

    private final MemberRepository memberRepository;
    private final TermRepository termRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    @Transactional
    public void bootstrap(String name, String studentId, String pin) {
        if (memberRepository.existsByRole(MemberRole.ADMIN)) {
            log.info("관리자 계정이 이미 있어 최초 관리자 생성을 건너뜁니다. BOOTSTRAP_ADMIN_* 환경변수는 지워도 됩니다.");
            return;
        }
        if (pin == null || !pin.matches("\\d{4}")) {
            throw new IllegalArgumentException("BOOTSTRAP_ADMIN_PIN은 4자리 숫자여야 합니다");
        }

        Optional<Term> currentTerm = findCurrentTerm();
        Member member = memberRepository
                .findByStudentId(studentId)
                .orElseGet(() -> memberRepository.save(
                        new Member(name, studentId, passwordEncoder.encode(pin), MemberRole.MEMBER, null)));
        member.applyAdminUpdate(null, true, currentTerm.orElse(null), MemberRole.ADMIN, true);
        auditLogRepository.save(AuditLog.of(member, "ADMIN_BOOTSTRAP", "member:" + studentId));

        if (currentTerm.isPresent()) {
            log.info("최초 관리자 생성 완료: 학번 {} (학기 {})", studentId, currentTerm.get().getName());
        } else {
            log.warn("최초 관리자 생성 완료: 학번 {} — 오늘 날짜가 포함된 학기가 없어 학기를 배정하지 못했습니다. "
                    + "term 테이블에 학기를 추가한 뒤 member.term_id를 지정해야 로그인할 수 있습니다.", studentId);
        }
    }

    private Optional<Term> findCurrentTerm() {
        LocalDate today = LocalDate.now(clock);
        return termRepository.findAll().stream()
                .filter(term -> term.isValidAt(today))
                .max(Comparator.comparing(Term::getStartDate));
    }
}
