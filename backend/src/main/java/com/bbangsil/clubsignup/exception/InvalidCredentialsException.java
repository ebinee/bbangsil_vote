package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class InvalidCredentialsException extends ClubSignupException {

    public InvalidCredentialsException() {
        super(HttpStatus.UNAUTHORIZED, "학번 또는 PIN이 올바르지 않습니다");
    }
}
