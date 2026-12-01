package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class LoginBlockedException extends ClubSignupException {

    public LoginBlockedException() {
        super(HttpStatus.TOO_MANY_REQUESTS, "로그인 실패가 너무 많아 잠시 로그인이 제한됐어요. 잠시 후 다시 시도하거나 운영진에게 문의하세요");
    }
}
