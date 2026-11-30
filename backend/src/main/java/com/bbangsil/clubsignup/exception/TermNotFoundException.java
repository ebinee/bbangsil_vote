package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class TermNotFoundException extends ClubSignupException {

    public TermNotFoundException(Long termId) {
        super(HttpStatus.NOT_FOUND, "존재하지 않는 학기입니다: " + termId);
    }
}
