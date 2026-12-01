package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.member.MemberRole;
import java.time.LocalDateTime;

public record AdminMemberResponse(
        Long id,
        String name,
        String studentId,
        String emoji,
        MemberRole role,
        boolean active,
        int failedPinAttempts,
        LocalDateTime lockedUntil,
        Long termId,
        String termName,
        LocalDateTime createdAt) {
}
