package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record ChangePinRequest(
        @NotNull(message = "현재 PIN을 입력하세요") String currentPin,
        @NotNull(message = "새 PIN을 입력하세요") @Pattern(regexp = "\\d{4}", message = "PIN은 4자리 숫자여야 합니다")
                String newPin) {
}
