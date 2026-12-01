package com.bbangsil.clubsignup.member;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.dto.BulkMemberImportRequest;
import com.bbangsil.clubsignup.dto.MemberImportPreviewResult;
import com.bbangsil.clubsignup.dto.MemberImportResult;
import com.bbangsil.clubsignup.exception.TermNotFoundException;
import com.bbangsil.clubsignup.service.MemberService;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class MemberServiceTest {

    @Autowired
    private MemberService memberService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private TermRepository termRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Term term;

    @BeforeEach
    void setUp() {
        term = termRepository.save(new Term("2026-2", LocalDate.now().minusDays(1), LocalDate.now().plusMonths(1)));
    }

    @Test
    void bulkImport_derivesPinFromStudentIdLast4Digits() {
        BulkMemberImportRequest request = new BulkMemberImportRequest("홍길동,20231234", false, term.getId(), null);

        MemberImportResult result = memberService.bulkImport(request);

        assertThat(result.created()).isEqualTo(1);
        assertThat(result.skipped()).isZero();
        Member member = memberRepository.findByStudentId("20231234").orElseThrow();
        assertThat(passwordEncoder.matches("1234", member.getPinHash())).isTrue();
        assertThat(member.getTerm().getId()).isEqualTo(term.getId());
    }

    @Test
    void bulkImport_skipsAlreadyRegisteredStudentId_andContinues() {
        memberRepository.save(new Member("기존회원", "20230001", "dummy-pin-hash", MemberRole.MEMBER, term));
        String csv = "기존회원,20230001\n신규회원,20230002";

        MemberImportResult result = memberService.bulkImport(new BulkMemberImportRequest(csv, false, term.getId(), null));

        assertThat(result.totalRows()).isEqualTo(2);
        assertThat(result.created()).isEqualTo(1);
        assertThat(result.skipped()).isEqualTo(1);
        assertThat(memberRepository.findByStudentId("20230002")).isPresent();
    }

    @Test
    void bulkImport_skipsHeaderRow_whenHasHeaderTrue() {
        String csv = "이름,학번\n신규회원,20230003";

        MemberImportResult result = memberService.bulkImport(new BulkMemberImportRequest(csv, true, term.getId(), null));

        assertThat(result.totalRows()).isEqualTo(1);
        assertThat(result.created()).isEqualTo(1);
        assertThat(memberRepository.findByStudentId("20230003")).isPresent();
    }

    @Test
    void bulkImport_reportsRowError_forMalformedLine_withoutFailingWholeBatch() {
        String csv = "이름만있음\n정상회원,20230004";

        MemberImportResult result = memberService.bulkImport(new BulkMemberImportRequest(csv, false, term.getId(), null));

        assertThat(result.totalRows()).isEqualTo(2);
        assertThat(result.created()).isEqualTo(1);
        assertThat(result.skipped()).isEqualTo(1);
        assertThat(memberRepository.findByStudentId("20230004")).isPresent();
    }

    @Test
    void bulkImport_acceptsTabSeparated_withStudentIdFirst() {
        // 엑셀에서 "학번\t이름" 순서로 복사해 붙여넣는 경우 — 쉼표 대신 탭, 순서도 반대.
        String csv = "20240001\t홍길동";

        MemberImportResult result = memberService.bulkImport(new BulkMemberImportRequest(csv, false, term.getId(), null));

        assertThat(result.created()).isEqualTo(1);
        Member member = memberRepository.findByStudentId("20240001").orElseThrow();
        assertThat(member.getName()).isEqualTo("홍길동");
    }

    @Test
    void bulkImport_rejectsUnknownTerm() {
        BulkMemberImportRequest request = new BulkMemberImportRequest("홍길동,20231234", false, 999_999L, null);

        assertThatThrownBy(() -> memberService.bulkImport(request)).isInstanceOf(TermNotFoundException.class);
    }

    @Test
    void bulkImport_reassignsExistingMemberTerm_whenReassignExistingTrue() {
        Term oldTerm = termRepository.save(new Term("2026-1", LocalDate.now().minusMonths(2), LocalDate.now().minusDays(2)));
        memberRepository.save(new Member("기존회원", "20230010", "dummy-pin-hash", MemberRole.MEMBER, oldTerm));
        String csv = "기존회원,20230010";

        MemberImportResult result =
                memberService.bulkImport(new BulkMemberImportRequest(csv, false, term.getId(), true));

        assertThat(result.reassigned()).isEqualTo(1);
        assertThat(result.created()).isZero();
        assertThat(memberRepository.findByStudentId("20230010").orElseThrow().getTerm().getId()).isEqualTo(term.getId());
    }

    @Test
    void previewImport_flagsExistingStudentIds() {
        memberRepository.save(new Member("기존회원", "20230020", "dummy-pin-hash", MemberRole.MEMBER, term));
        String csv = "기존회원,20230020\n신규회원,20230021";

        MemberImportPreviewResult preview = memberService.previewImport(csv, false);

        assertThat(preview.totalRows()).isEqualTo(2);
        assertThat(preview.rows().get(0).existing()).isTrue();
        assertThat(preview.rows().get(0).existingName()).isEqualTo("기존회원");
        assertThat(preview.rows().get(1).existing()).isFalse();
    }
}
