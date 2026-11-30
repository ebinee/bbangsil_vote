package com.bbangsil.clubsignup.exception;

import org.springframework.http.HttpStatus;

public class VoteNotFoundException extends ClubSignupException {

    public VoteNotFoundException(Long pollId, Long itemId, Long memberId) {
        super(HttpStatus.NOT_FOUND,
                "투표 내역이 없습니다: poll=" + pollId + ", item=" + itemId + ", member=" + memberId);
    }

    public VoteNotFoundException(Long voteId) {
        super(HttpStatus.NOT_FOUND, "존재하지 않는 투표 기록입니다: " + voteId);
    }
}
