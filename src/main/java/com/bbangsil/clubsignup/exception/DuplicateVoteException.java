package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class DuplicateVoteException extends ClubSignupException {

    public DuplicateVoteException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}
