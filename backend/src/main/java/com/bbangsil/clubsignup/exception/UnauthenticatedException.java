package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class UnauthenticatedException extends ClubSignupException {

    public UnauthenticatedException() {
        super(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다");
    }
}
