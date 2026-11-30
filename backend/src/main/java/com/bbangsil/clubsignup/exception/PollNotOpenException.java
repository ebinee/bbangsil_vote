package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class PollNotOpenException extends ClubSignupException {

    public PollNotOpenException(Long pollId) {
        super(HttpStatus.CONFLICT, "투표 가능한 시간이 아닙니다: " + pollId);
    }
}
