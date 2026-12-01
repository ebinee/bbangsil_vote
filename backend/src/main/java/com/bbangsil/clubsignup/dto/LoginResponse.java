package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.member.MemberRole;

public record LoginResponse(Long id, String name, MemberRole role, boolean mustChangePin) {
}
