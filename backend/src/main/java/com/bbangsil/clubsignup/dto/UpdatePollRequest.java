package com.bbangsil.clubsignup.dto;

import com.bbangsil.clubsignup.domain.poll.PollStatus;
import java.time.LocalDateTime;

public record UpdatePollRequest(String title, LocalDateTime opensAt, LocalDateTime closesAt, PollStatus status) {
}
