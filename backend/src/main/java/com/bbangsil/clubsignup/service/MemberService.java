package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.dto.AdminMemberResponse;
import com.bbangsil.clubsignup.dto.BulkMemberImportRequest;
import com.bbangsil.clubsignup.dto.MemberImportResult;
import com.bbangsil.clubsignup.dto.MemberImportRowResult;
import com.bbangsil.clubsignup.dto.UpdateMemberRequest;
import com.bbangsil.clubsignup.exception.MemberNotFoundException;
import com.bbangsil.clubsignup.exception.TermNotFoundException;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class MemberService {

    private static final int PIN_LENGTH = 4;

    private final MemberRepository memberRepository;
    private final TermRepository termRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public MemberImportResult bulkImport(BulkMemberImportRequest request) {
        Term term = termRepository.findById(request.termId()).orElseThrow(() -> new TermNotFoundException(request.termId()));

        String[] lines = request.csv().split("\\r?\\n");
        int start = request.hasHeader() && lines.length > 0 ? 1 : 0;

        List<MemberImportRowResult> rows = new ArrayList<>();
        int created = 0;
        int skipped = 0;
        int totalRows = 0;

        for (int i = start; i < lines.length; i++) {
            String line = lines[i];
            if (line.isBlank()) {
                continue;
            }
            totalRows++;
            int rowNumber = i + 1;

            try {
                ParsedRow row = parseRow(line);
                if (memberRepository.findByStudentId(row.studentId()).isPresent()) {
                    rows.add(new MemberImportRowResult(rowNumber, row.studentId(), false, "이미 등록된 학번입니다 (건너뜀)"));
                    skipped++;
                    continue;
                }

                String pin = derivePin(row.studentId());
                Member member = new Member(row.name(), row.studentId(), passwordEncoder.encode(pin), MemberRole.MEMBER, term);
                memberRepository.save(member);
                auditLogRepository.save(AuditLog.of(null, "MEMBER_BULK_IMPORTED", "member:" + row.studentId()));

                rows.add(new MemberImportRowResult(rowNumber, row.studentId(), true, "등록됨"));
                created++;
            } catch (IllegalArgumentException ex) {
                rows.add(new MemberImportRowResult(rowNumber, null, false, ex.getMessage()));
                skipped++;
            }
        }

        return new MemberImportResult(totalRows, created, skipped, rows);
    }

    @Transactional(readOnly = true)
    public List<AdminMemberResponse> listMembers() {
        return memberRepository.findAllByOrderByIdAsc().stream().map(this::toAdminResponse).toList();
    }

    @Transactional
    public AdminMemberResponse updateMember(Long id, UpdateMemberRequest request) {
        Member member = memberRepository.findById(id).orElseThrow(() -> new MemberNotFoundException(id));
        Term term = request.termId() != null
                ? termRepository.findById(request.termId()).orElseThrow(() -> new TermNotFoundException(request.termId()))
                : null;
        member.applyAdminUpdate(request.active(), term, request.role(), Boolean.TRUE.equals(request.unlock()));
        auditLogRepository.save(AuditLog.of(null, "MEMBER_UPDATED", "member:" + member.getStudentId()));
        return toAdminResponse(member);
    }

    @Transactional
    public void resetPin(Long id) {
        Member member = memberRepository.findById(id).orElseThrow(() -> new MemberNotFoundException(id));
        String pin = derivePin(member.getStudentId());
        member.resetPin(passwordEncoder.encode(pin));
        auditLogRepository.save(AuditLog.of(null, "MEMBER_PIN_RESET", "member:" + member.getStudentId()));
    }

    private AdminMemberResponse toAdminResponse(Member member) {
        Term term = member.getTerm();
        return new AdminMemberResponse(
                member.getId(),
                member.getName(),
                member.getStudentId(),
                member.getRole(),
                member.isActive(),
                member.getFailedPinAttempts(),
                member.getLockedUntil(),
                term != null ? term.getId() : null,
                term != null ? term.getName() : null,
                member.getCreatedAt());
    }

    private ParsedRow parseRow(String line) {
        String[] cols = line.split(",", -1);
        if (cols.length < 2) {
            throw new IllegalArgumentException("이름, 학번 두 열이 필요합니다: " + line);
        }

        String name = stripQuotes(cols[0]);
        String studentId = stripQuotes(cols[1]);

        if (name.isEmpty() || studentId.isEmpty()) {
            throw new IllegalArgumentException("이름 또는 학번이 비어 있습니다: " + line);
        }

        return new ParsedRow(name, studentId);
    }

    private String derivePin(String studentId) {
        String digits = digitsOnly(studentId);
        if (digits.length() < PIN_LENGTH) {
            throw new IllegalArgumentException("PIN을 만들 숫자(학번)가 부족합니다: " + studentId);
        }
        return digits.substring(digits.length() - PIN_LENGTH);
    }

    private String digitsOnly(String value) {
        return value.replaceAll("\\D", "");
    }

    private String stripQuotes(String value) {
        String trimmed = value.trim();
        if (trimmed.length() >= 2 && trimmed.startsWith("\"") && trimmed.endsWith("\"")) {
            trimmed = trimmed.substring(1, trimmed.length() - 1).replace("\"\"", "\"");
        }
        return trimmed.trim();
    }

    private record ParsedRow(String name, String studentId) {
    }
}
