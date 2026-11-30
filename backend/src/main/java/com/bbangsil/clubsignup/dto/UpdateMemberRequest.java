package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.member.MemberRole;

public record UpdateMemberRequest(Boolean active, Long termId, MemberRole role, Boolean unlock) {
}
