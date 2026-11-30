package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class AccountNotEligibleException extends ClubSignupException {

    public AccountNotEligibleException() {
        super(HttpStatus.FORBIDDEN, "학기가 배정되지 않았거나 만료되었습니다. 관리자에게 문의하세요");
    }
}
