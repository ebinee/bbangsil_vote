package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class AlreadyCancelledVoteException extends ClubSignupException {

    public AlreadyCancelledVoteException(Long itemId, Long memberId) {
        super(HttpStatus.CONFLICT, "이미 취소된 투표입니다: item=" + itemId + ", member=" + memberId);
    }
}
