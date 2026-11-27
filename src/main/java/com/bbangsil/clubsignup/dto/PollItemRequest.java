package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record PollItemRequest(@NotBlank String label, LocalDate itemDate, Integer capacity) {
}
