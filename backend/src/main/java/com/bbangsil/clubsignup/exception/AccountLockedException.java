package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class AccountLockedException extends ClubSignupException {

    public AccountLockedException() {
        super(HttpStatus.LOCKED, "PIN을 5회 잘못 입력하여 계정이 잠겼습니다. 10분 후 다시 시도하세요");
    }
}
