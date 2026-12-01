package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record BulkMemberImportRequest(
        @NotBlank String csv,
        boolean hasHeader,
        @NotNull Long termId,
        // 이미 등록된 학번을 만나면 기본은 건너뛴다. true면 그 회원의 학기를 이번 termId로
        // 재배정한다 — 프론트에서 겹치는 회원 목록을 보여주고 확인받은 뒤에만 true로 보낸다.
        Boolean reassignExisting) {
}
