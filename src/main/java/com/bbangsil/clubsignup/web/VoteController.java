package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.VoteRequest;
import com.bbangsil.clubsignup.dto.VoteResult;
import com.bbangsil.clubsignup.service.VoteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class VoteController {

    private final VoteService voteService;

    @PostMapping("/polls/{pollId}/items/{itemId}/vote")
    public ResponseEntity<VoteResult> vote(
            @PathVariable Long pollId, @PathVariable Long itemId, @Valid @RequestBody VoteRequest request) {
        VoteResult result = voteService.vote(pollId, itemId, request.memberId());
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @DeleteMapping("/polls/{pollId}/items/{itemId}/vote")
    public ResponseEntity<Void> cancel(
            @PathVariable Long pollId, @PathVariable Long itemId, @Valid @RequestBody VoteRequest request) {
        voteService.cancel(pollId, itemId, request.memberId());
        return ResponseEntity.noContent().build();
    }
}
