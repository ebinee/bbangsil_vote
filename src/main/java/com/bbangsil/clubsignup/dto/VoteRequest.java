package com.bbangsil.clubsignup.dto;

import jakarta.validation.constraints.NotNull;

public record VoteRequest(@NotNull Long memberId) {
}
