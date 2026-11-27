package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.vote.VoteStatus;

public record VoteResult(VoteStatus status, int position) {
}
