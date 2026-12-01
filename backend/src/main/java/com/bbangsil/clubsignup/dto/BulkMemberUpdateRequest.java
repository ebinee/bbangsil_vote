package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.member.MemberRole;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/** 선택한 회원들에게 같은 변경을 한 번에 적용한다. null인 필드는 바꾸지 않는다. */
public record BulkMemberUpdateRequest(
        @NotEmpty(message = "회원을 한 명 이상 선택하세요") List<Long> memberIds,
        Boolean active,
        Long termId,
        MemberRole role,
        Boolean unlock) {

    public UpdateMemberRequest toUpdate() {
        return new UpdateMemberRequest(null, active, termId, role, unlock);
    }
}
