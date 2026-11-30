package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record BulkMemberImportRequest(
        @NotBlank String csv,
        boolean hasHeader,
        @NotNull Long termId) {
}
