package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class PinChangeRequiredException extends ClubSignupException {

    public PinChangeRequiredException() {
        super(HttpStatus.FORBIDDEN, "초기 PIN을 먼저 변경해야 합니다");
    }
}
