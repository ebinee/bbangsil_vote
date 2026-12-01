package com.bbangsil.clubsignup.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;

public record CreatePollRequest(
        @NotBlank String title,
        boolean anonymous,
        boolean multiSelect,
        @Size(min = 2, message = "항목은 2개 이상이어야 합니다") List<@Valid PollItemRequest> items,
        @NotNull LocalDateTime opensAt,
        @NotNull LocalDateTime closesAt) {
}
