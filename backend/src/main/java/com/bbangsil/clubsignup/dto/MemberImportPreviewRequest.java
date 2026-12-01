package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;

public record MemberImportPreviewRequest(@NotBlank String csv, boolean hasHeader) {
}
