package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class ForbiddenException extends ClubSignupException {

    public ForbiddenException() {
        super(HttpStatus.FORBIDDEN, "접근 권한이 없습니다");
    }
}
