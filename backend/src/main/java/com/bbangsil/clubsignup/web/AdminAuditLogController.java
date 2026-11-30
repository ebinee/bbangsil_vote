package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.AuditLogResponse;
import com.bbangsil.clubsignup.service.AuditLogService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin/audit-logs")
public class AdminAuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping
    public List<AuditLogResponse> listRecent() {
        return auditLogService.listRecent();
    }
}
