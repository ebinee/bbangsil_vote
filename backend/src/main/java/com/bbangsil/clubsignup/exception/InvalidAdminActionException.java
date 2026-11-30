package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class InvalidAdminActionException extends ClubSignupException {

    public InvalidAdminActionException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}
