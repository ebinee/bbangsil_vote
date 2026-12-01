package com.bbangsil.clubsignup.member;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.domain.vote.Vote;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.dto.BulkActionResult;
import com.bbangsil.clubsignup.dto.BulkMemberUpdateRequest;
import com.bbangsil.clubsignup.dto.UpdateMemberRequest;
import com.bbangsil.clubsignup.exception.InvalidAdminActionException;
import com.bbangsil.clubsignup.exception.MemberNotFoundException;
import com.bbangsil.clubsignup.service.MemberService;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class MemberBulkActionTest {

    @Autowired
    private MemberService memberService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private TermRepository termRepository;

    @Autowired
    private PollRepository pollRepository;

    @Autowired
    private PollItemRepository pollItemRepository;

    @Autowired
    private VoteRepository voteRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private EntityManager entityManager;

    private Member admin;
    private Member a;
    private Member b;

    private Member save(String studentId, MemberRole role) {
        return memberRepository.save(
                new Member("회원" + studentId, studentId, passwordEncoder.encode("9999"), role, null));
    }

    @BeforeEach
    void setUp() {
        admin = save("bulk-00000001", MemberRole.ADMIN);
        a = save("bulk-00001111", MemberRole.MEMBER);
        b = save("bulk-00002222", MemberRole.MEMBER);
    }

    @Test
    void bulkUpdate_assignsTermAndRoleToAllSelected() {
        Term term = termRepository.save(new Term("bulk-term", LocalDate.now(), LocalDate.now().plusDays(30)));

        BulkActionResult result = memberService.bulkUpdate(
                admin.getId(), new BulkMemberUpdateRequest(List.of(a.getId(), b.getId()), null, term.getId(), MemberRole.ADMIN, null));

        assertThat(result.affected()).isEqualTo(2);
        assertThat(a.getTerm().getId()).isEqualTo(term.getId());
        assertThat(b.getRole()).isEqualTo(MemberRole.ADMIN);
    }

    @Test
    void cannotDemoteOrDeactivateOrDeleteSelf() {
        assertThatThrownBy(() -> memberService.updateMember(
                        admin.getId(), admin.getId(), new UpdateMemberRequest(null, null, null, MemberRole.MEMBER, null)))
                .isInstanceOf(InvalidAdminActionException.class);
        assertThatThrownBy(() -> memberService.bulkUpdate(
                        admin.getId(), new BulkMemberUpdateRequest(List.of(a.getId(), admin.getId()), false, null, null, null)))
                .isInstanceOf(InvalidAdminActionException.class);
        assertThatThrownBy(() -> memberService.bulkDelete(admin.getId(), List.of(a.getId(), admin.getId())))
                .isInstanceOf(InvalidAdminActionException.class);
    }

    @Test
    void bulkResetPin_setsLast4DigitsOfStudentId() {
        memberService.bulkResetPin(List.of(a.getId(), b.getId()));

        assertThat(passwordEncoder.matches("1111", a.getPinHash())).isTrue();
        assertThat(passwordEncoder.matches("2222", b.getPinHash())).isTrue();
    }

    @Test
    void bulkDelete_removesMembersAndTheirVotes_keepsAuditLogs() {
        LocalDateTime now = LocalDateTime.now();
        Poll poll = pollRepository.save(new Poll("삭제테스트", false, true, now.minusHours(1), now.plusHours(1)));
        PollItem item = pollItemRepository.save(new PollItem(poll, "항목", null, 0));
        voteRepository.save(new Vote(item, a));
        Vote remaining = voteRepository.save(new Vote(item, b));
        AuditLog oldLog = auditLogRepository.save(AuditLog.of(a, "LOGIN_SUCCESS", "member:" + a.getStudentId()));
        entityManager.flush();

        BulkActionResult result = memberService.bulkDelete(admin.getId(), List.of(a.getId()));
        entityManager.flush();
        entityManager.clear();

        assertThat(result.affected()).isEqualTo(1);
        assertThat(memberRepository.findById(a.getId())).isEmpty();
        assertThat(voteRepository.findWithMemberByPollItemIdOrderByIdAsc(item.getId()))
                .extracting(Vote::getId)
                .containsExactly(remaining.getId());
        AuditLog kept = auditLogRepository.findById(oldLog.getId()).orElseThrow();
        assertThat(kept.getActor()).isNull();
        assertThat(kept.getTarget()).contains(a.getStudentId());
    }

    @Test
    void unknownMemberId_rejectsWholeBatch() {
        assertThatThrownBy(() -> memberService.bulkResetPin(List.of(a.getId(), -1L)))
                .isInstanceOf(MemberNotFoundException.class);
    }
}
