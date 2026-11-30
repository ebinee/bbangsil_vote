package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.poll.PollStatus;
import java.time.LocalDateTime;
import java.util.List;

public record PollResponse(
        Long id,
        String title,
        boolean anonymous,
        boolean multiSelect,
        LocalDateTime opensAt,
        LocalDateTime closesAt,
        PollStatus status,
        List<PollItemResponse> items) {
}
