package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRole;

public record MeResponse(
        Long id, String name, String studentId, MemberRole role, String emoji, boolean mustChangePin) {

    public static MeResponse from(Member member) {
        return new MeResponse(
                member.getId(),
                member.getName(),
                member.getStudentId(),
                member.getRole(),
                member.getDisplayEmoji(),
                member.isMustChangePin());
    }
}
