package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.poll.PollCapacityMode;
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
        @NotNull PollCapacityMode capacityMode,
        Integer capacityValue,
        @NotEmpty List<@Valid PollItemRequest> items,
        @NotNull LocalDateTime opensAt,
        @NotNull LocalDateTime closesAt) {
}
