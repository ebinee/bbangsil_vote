package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class IncorrectPinException extends ClubSignupException {

    public IncorrectPinException() {
        super(HttpStatus.BAD_REQUEST, "현재 PIN이 올바르지 않습니다");
    }
}
