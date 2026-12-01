package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.authsession.AuthSessionRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.dto.AdminMemberResponse;
import com.bbangsil.clubsignup.dto.BulkActionResult;
import com.bbangsil.clubsignup.dto.BulkMemberImportRequest;
import com.bbangsil.clubsignup.dto.BulkMemberUpdateRequest;
import com.bbangsil.clubsignup.dto.MemberImportPreviewResult;
import com.bbangsil.clubsignup.dto.MemberImportPreviewRow;
import com.bbangsil.clubsignup.dto.MemberImportResult;
import com.bbangsil.clubsignup.dto.MemberImportRowResult;
import com.bbangsil.clubsignup.dto.UpdateMemberRequest;
import com.bbangsil.clubsignup.exception.InvalidAdminActionException;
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
    private final VoteRepository voteRepository;
    private final AuthSessionRepository authSessionRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;

    /** 커밋 전에 CSV의 학번이 기존 회원과 겹치는지 미리 보여준다(실제 등록/배정은 하지 않음). */
    @Transactional(readOnly = true)
    public MemberImportPreviewResult previewImport(String csv, boolean hasHeader) {
        String[] lines = csv.split("\\r?\\n");
        int start = hasHeader && lines.length > 0 ? 1 : 0;

        List<MemberImportPreviewRow> rows = new ArrayList<>();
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
                Member existing = memberRepository.findByStudentId(row.studentId()).orElse(null);
                if (existing != null) {
                    Term existingTerm = existing.getTerm();
                    rows.add(new MemberImportPreviewRow(
                            rowNumber,
                            row.studentId(),
                            row.name(),
                            true,
                            existing.getName(),
                            existingTerm != null ? existingTerm.getName() : null));
                } else {
                    rows.add(new MemberImportPreviewRow(rowNumber, row.studentId(), row.name(), false, null, null));
                }
            } catch (IllegalArgumentException ex) {
                rows.add(new MemberImportPreviewRow(rowNumber, null, null, false, null, null));
            }
        }
        return new MemberImportPreviewResult(totalRows, rows);
    }

    @Transactional
    public MemberImportResult bulkImport(BulkMemberImportRequest request) {
        Term term = termRepository.findById(request.termId()).orElseThrow(() -> new TermNotFoundException(request.termId()));
        boolean reassignExisting = Boolean.TRUE.equals(request.reassignExisting());

        String[] lines = request.csv().split("\\r?\\n");
        int start = request.hasHeader() && lines.length > 0 ? 1 : 0;

        List<MemberImportRowResult> rows = new ArrayList<>();
        int created = 0;
        int skipped = 0;
        int reassigned = 0;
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
                Member existing = memberRepository.findByStudentId(row.studentId()).orElse(null);
                if (existing != null) {
                    if (reassignExisting) {
                        existing.assignTerm(term);
                        auditLogRepository.save(AuditLog.of(
                                null, "MEMBER_TERM_REASSIGNED_VIA_IMPORT", "member:" + row.studentId() + " -> term:" + term.getName()));
                        rows.add(new MemberImportRowResult(rowNumber, row.studentId(), true, "기존 회원 — 학기를 재배정했어요"));
                        reassigned++;
                    } else {
                        rows.add(new MemberImportRowResult(rowNumber, row.studentId(), false, "이미 등록된 학번입니다 (건너뜀)"));
                        skipped++;
                    }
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

        return new MemberImportResult(totalRows, created, skipped, reassigned, rows);
    }

    @Transactional(readOnly = true)
    public List<AdminMemberResponse> listMembers() {
        return memberRepository.findAllByOrderByIdAsc().stream().map(this::toAdminResponse).toList();
    }

    @Transactional
    public AdminMemberResponse updateMember(Long actorId, Long id, UpdateMemberRequest request) {
        Member member = memberRepository.findById(id).orElseThrow(() -> new MemberNotFoundException(id));
        Term term = resolveTerm(request.termId());
        applyUpdate(actorId, member, term, request);
        return toAdminResponse(member);
    }

    /** 선택한 회원 전체에 같은 변경을 적용한다. 하나라도 실패하면(예: 본인 강등) 전체가 롤백된다. */
    @Transactional
    public BulkActionResult bulkUpdate(Long actorId, BulkMemberUpdateRequest request) {
        List<Member> members = findAll(request.memberIds());
        Term term = resolveTerm(request.termId());
        UpdateMemberRequest update = request.toUpdate();
        members.forEach(member -> applyUpdate(actorId, member, term, update));
        return new BulkActionResult(members.size());
    }

    @Transactional
    public void resetPin(Long id) {
        Member member = memberRepository.findById(id).orElseThrow(() -> new MemberNotFoundException(id));
        resetPinToDefault(member);
    }

    @Transactional
    public BulkActionResult bulkResetPin(List<Long> memberIds) {
        List<Member> members = findAll(memberIds);
        members.forEach(this::resetPinToDefault);
        return new BulkActionResult(members.size());
    }

    /**
     * 회원 삭제. 그 회원의 투표·로그인 세션도 함께 지운다(다른 회원 순서는 취소와 같은 방식으로 당겨짐).
     * 감사로그는 분쟁 근거라 지우지 않고 작성자 연결만 끊는다(target에 학번/이름이 남음).
     */
    @Transactional
    public BulkActionResult bulkDelete(Long actorId, List<Long> memberIds) {
        if (memberIds.contains(actorId)) {
            throw new InvalidAdminActionException("본인 계정은 삭제할 수 없습니다");
        }
        List<Member> members = findAll(memberIds);
        List<Long> ids = members.stream().map(Member::getId).toList();
        List<String> targets = members.stream()
                .map(member -> "member:" + member.getStudentId() + " " + member.getName())
                .toList();

        // 아래 벌크 쿼리들은 영속성 컨텍스트를 flush/clear한다 — 이후 members 엔티티는 detached라 쓰지 않는다.
        voteRepository.deleteByMemberIds(ids);
        authSessionRepository.deleteByMemberIds(ids);
        auditLogRepository.detachActor(ids);
        memberRepository.deleteByIds(ids);
        targets.forEach(target -> auditLogRepository.save(AuditLog.of(null, "MEMBER_DELETED", target)));
        return new BulkActionResult(ids.size());
    }

    private void applyUpdate(Long actorId, Member member, Term term, UpdateMemberRequest request) {
        if (member.getId().equals(actorId)) {
            if (request.role() == MemberRole.MEMBER) {
                throw new InvalidAdminActionException("본인의 관리자 권한은 해제할 수 없습니다. 다른 관리자에게 요청하세요");
            }
            if (Boolean.FALSE.equals(request.active())) {
                throw new InvalidAdminActionException("본인 계정은 비활성화할 수 없습니다");
            }
        }
        String trimmedName = request.name() != null ? request.name().trim() : null;
        if (trimmedName != null && trimmedName.isEmpty()) {
            throw new InvalidAdminActionException("이름은 비어 있을 수 없습니다");
        }
        String oldName = member.getName();
        member.applyAdminUpdate(trimmedName, request.active(), term, request.role(), Boolean.TRUE.equals(request.unlock()));
        String nameChange = trimmedName != null && !trimmedName.equals(oldName) ? " " + oldName + " -> " + trimmedName : "";
        auditLogRepository.save(AuditLog.of(null, "MEMBER_UPDATED", "member:" + member.getStudentId() + nameChange));
    }

    private void resetPinToDefault(Member member) {
        String pin = derivePin(member.getStudentId());
        member.resetPin(passwordEncoder.encode(pin));
        auditLogRepository.save(AuditLog.of(null, "MEMBER_PIN_RESET", "member:" + member.getStudentId()));
    }

    private Term resolveTerm(Long termId) {
        return termId != null
                ? termRepository.findById(termId).orElseThrow(() -> new TermNotFoundException(termId))
                : null;
    }

    private List<Member> findAll(List<Long> memberIds) {
        List<Long> distinct = memberIds.stream().distinct().toList();
        List<Member> members = memberRepository.findAllById(distinct);
        if (members.size() != distinct.size()) {
            Long missing = distinct.stream()
                    .filter(id -> members.stream().noneMatch(m -> m.getId().equals(id)))
                    .findFirst()
                    .orElseThrow();
            throw new MemberNotFoundException(missing);
        }
        return members;
    }

    private AdminMemberResponse toAdminResponse(Member member) {
        Term term = member.getTerm();
        return new AdminMemberResponse(
                member.getId(),
                member.getName(),
                member.getStudentId(),
                member.getDisplayEmoji(),
                member.getRole(),
                member.isActive(),
                member.getFailedPinAttempts(),
                member.getLockedUntil(),
                term != null ? term.getId() : null,
                term != null ? term.getName() : null,
                member.getCreatedAt());
    }

    private ParsedRow parseRow(String line) {
        String[] cols = splitColumns(line);
        if (cols.length < 2) {
            throw new IllegalArgumentException("이름, 학번 두 열이 필요합니다: " + line);
        }

        String first = stripQuotes(cols[0]);
        String second = stripQuotes(cols[1]);

        if (first.isEmpty() || second.isEmpty()) {
            throw new IllegalArgumentException("이름 또는 학번이 비어 있습니다: " + line);
        }

        // 엑셀/시트에서 그대로 붙여넣으면 "학번  이름" 순서인 경우가 많다. 두 열 중
        // 숫자로만 이뤄진 쪽을 학번으로 보고, 순서(이름,학번 / 학번,이름) 상관없이 받는다.
        boolean firstIsStudentId = isDigitsOnly(first);
        String name = firstIsStudentId ? second : first;
        String studentId = firstIsStudentId ? first : second;

        return new ParsedRow(name, studentId);
    }

    /** 쉼표 CSV, 엑셀 붙여넣기(탭 구분), 공백으로 나눈 텍스트를 모두 받는다. */
    private String[] splitColumns(String line) {
        if (line.contains(",")) {
            return line.split(",", -1);
        }
        if (line.contains("\t")) {
            return line.split("\t", -1);
        }
        return line.trim().split("\\s+");
    }

    private boolean isDigitsOnly(String value) {
        return !value.isEmpty() && digitsOnly(value).equals(value);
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
