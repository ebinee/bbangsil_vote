package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class PollItemNotFoundException extends ClubSignupException {

    public PollItemNotFoundException(Long pollId, Long itemId) {
        super(HttpStatus.NOT_FOUND, "존재하지 않는 투표 항목입니다: poll=" + pollId + ", item=" + itemId);
    }
}
