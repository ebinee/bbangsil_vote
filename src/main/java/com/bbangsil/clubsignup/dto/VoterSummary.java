package com.bbangsil.clubsignup.dto;

import java.time.LocalDateTime;

public record VoterSummary(Long memberId, String displayName, int position, LocalDateTime createdAt) {
}
