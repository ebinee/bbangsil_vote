package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangeEmojiRequest(
        @NotBlank(message = "이모지를 선택하세요") @Size(max = 16, message = "이모지가 너무 깁니다") String emoji) {
}
