package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record CreateTermRequest(@NotBlank String name, @NotNull LocalDate startDate, @NotNull LocalDate endDate) {
}
