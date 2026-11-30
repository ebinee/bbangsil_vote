package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RegisterRequest(
        @NotBlank String name,
        @NotBlank String studentId,
        @Pattern(regexp = "\\d{4}", message = "PIN은 4자리 숫자여야 합니다") String pin) {
}
