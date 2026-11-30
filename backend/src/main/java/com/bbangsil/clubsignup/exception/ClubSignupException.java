package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public abstract class ClubSignupException extends RuntimeException {

    private final HttpStatus status;

    protected ClubSignupException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
