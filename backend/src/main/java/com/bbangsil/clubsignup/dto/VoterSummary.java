package com.bbangsil.clubsignup.dto;

import java.time.LocalDateTime;

public record VoterSummary(
        Long voteId, Long memberId, String displayName, String emoji, int position, LocalDateTime createdAt) {
}
