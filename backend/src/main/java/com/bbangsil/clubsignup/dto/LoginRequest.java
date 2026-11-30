package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(@NotBlank String studentId, @NotBlank String pin) {
}
