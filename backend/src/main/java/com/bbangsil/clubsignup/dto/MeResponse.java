package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.member.MemberRole;

public record MeResponse(Long id, String name, String studentId, MemberRole role, String emoji) {
}
