package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class WeakPinException extends ClubSignupException {

    public WeakPinException() {
        super(HttpStatus.BAD_REQUEST, "학번 뒷자리(초기 PIN)는 새 PIN으로 쓸 수 없어요");
    }
}
