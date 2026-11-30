package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record BulkMemberIdsRequest(@NotEmpty(message = "회원을 한 명 이상 선택하세요") List<Long> memberIds) {
}
