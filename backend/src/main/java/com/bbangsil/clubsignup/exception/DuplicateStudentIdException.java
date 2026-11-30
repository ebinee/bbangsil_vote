package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class DuplicateStudentIdException extends ClubSignupException {

    public DuplicateStudentIdException(String studentId) {
        super(HttpStatus.CONFLICT, "이미 등록된 학번입니다: " + studentId);
    }
}
