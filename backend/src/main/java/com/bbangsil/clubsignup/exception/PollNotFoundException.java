package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class PollNotFoundException extends ClubSignupException {

    public PollNotFoundException(Long pollId) {
        super(HttpStatus.NOT_FOUND, "존재하지 않는 투표입니다: " + pollId);
    }
}
