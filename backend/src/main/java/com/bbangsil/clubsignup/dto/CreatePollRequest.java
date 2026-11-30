package com.bbangsil.clubsignup.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.List;

public record CreatePollRequest(
        @NotBlank String title,
        boolean anonymous,
        boolean multiSelect,
        @NotEmpty List<@Valid PollItemRequest> items,
        @NotNull LocalDateTime opensAt,
        @NotNull LocalDateTime closesAt) {
}
