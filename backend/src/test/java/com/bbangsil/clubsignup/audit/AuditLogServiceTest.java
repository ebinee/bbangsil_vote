package com.bbangsil.clubsignup.audit;

import static org.assertj.core.api.Assertions.assertThat;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.dto.AuditLogResponse;
import com.bbangsil.clubsignup.service.AuditLogService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class AuditLogServiceTest {

    @Autowired
    private AuditLogService auditLogService;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private MemberRepository memberRepository;

    @Test
    void listRecent_includesActorNameWhenPresent_andNullWhenSystemAction() {
        Member actor = memberRepository.save(
                new Member("감사로그-회원", "audit-1001", "dummy-pin-hash", MemberRole.MEMBER, null));
        auditLogRepository.save(AuditLog.of(actor, "LOGIN_SUCCESS", "member:audit-1001"));
        auditLogRepository.save(AuditLog.of(null, "MEMBER_BULK_IMPORTED", "member:audit-1002"));

        List<AuditLogResponse> logs = auditLogService.listRecent();

        AuditLogResponse withActor =
                logs.stream().filter(l -> "LOGIN_SUCCESS".equals(l.action())).findFirst().orElseThrow();
        assertThat(withActor.actorId()).isEqualTo(actor.getId());
        assertThat(withActor.actorName()).isEqualTo("감사로그-회원");

        AuditLogResponse systemAction =
                logs.stream().filter(l -> "MEMBER_BULK_IMPORTED".equals(l.action())).findFirst().orElseThrow();
        assertThat(systemAction.actorId()).isNull();
        assertThat(systemAction.actorName()).isNull();
    }

    @Test
    void listRecent_ordersNewestFirst() {
        auditLogRepository.save(AuditLog.of(null, "FIRST", "t:1"));
        auditLogRepository.save(AuditLog.of(null, "SECOND", "t:2"));

        List<AuditLogResponse> logs = auditLogService.listRecent();

        int firstIndex = indexOfAction(logs, "FIRST");
        int secondIndex = indexOfAction(logs, "SECOND");
        assertThat(secondIndex).isLessThan(firstIndex);
    }

    private int indexOfAction(List<AuditLogResponse> logs, String action) {
        for (int i = 0; i < logs.size(); i++) {
            if (logs.get(i).action().equals(action)) {
                return i;
            }
        }
        throw new AssertionError("action not found: " + action);
    }
}
