package com.bbangsil.clubsignup.dto;

import java.time.LocalDate;
import java.util.List;

public record PollItemResponse(Long id, String label, LocalDate itemDate, List<VoterSummary> voters) {
}
