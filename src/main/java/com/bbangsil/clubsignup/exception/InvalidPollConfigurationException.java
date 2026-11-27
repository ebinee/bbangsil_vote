package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class InvalidPollConfigurationException extends ClubSignupException {

    public InvalidPollConfigurationException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}
