package com.bbangsil.clubsignup.dto;

import java.time.LocalDateTime;

public record AuditLogResponse(Long id, Long actorId, String actorName, String action, String target, LocalDateTime createdAt) {
}
