package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class MemberNotFoundException extends ClubSignupException {

    public MemberNotFoundException(Long memberId) {
        super(HttpStatus.NOT_FOUND, "존재하지 않는 회원입니다: " + memberId);
    }
}
