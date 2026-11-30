package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.dto.AuditLogResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Transactional(readOnly = true)
    public List<AuditLogResponse> listRecent() {
        return auditLogRepository.findTop200ByOrderByIdDesc().stream().map(this::toResponse).toList();
    }

    private AuditLogResponse toResponse(AuditLog log) {
        Member actor = log.getActor();
        return new AuditLogResponse(
                log.getId(),
                actor != null ? actor.getId() : null,
                actor != null ? actor.getName() : null,
                log.getAction(),
                log.getTarget(),
                log.getCreatedAt());
    }
}
