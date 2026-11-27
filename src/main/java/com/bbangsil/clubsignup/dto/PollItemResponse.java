package com.bbangsil.clubsignup.dto;

import java.time.LocalDate;
import java.util.List;

public record PollItemResponse(
        Long id,
        String label,
        LocalDate itemDate,
        Integer capacity,
        List<VoterSummary> confirmed,
        List<VoterSummary> waitlisted) {
}
