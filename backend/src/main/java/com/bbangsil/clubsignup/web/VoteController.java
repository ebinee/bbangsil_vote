package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.VoteResult;
import com.bbangsil.clubsignup.service.SessionService.SessionPrincipal;
import com.bbangsil.clubsignup.service.VoteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class VoteController {

    private final VoteService voteService;

    @PostMapping("/polls/{pollId}/items/{itemId}/vote")
    public ResponseEntity<VoteResult> vote(
            @PathVariable Long pollId,
            @PathVariable Long itemId,
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal) {
        VoteResult result = voteService.vote(pollId, itemId, principal.memberId());
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @DeleteMapping("/polls/{pollId}/items/{itemId}/vote")
    public ResponseEntity<Void> cancel(
            @PathVariable Long pollId,
            @PathVariable Long itemId,
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal) {
        voteService.cancel(pollId, itemId, principal.memberId());
        return ResponseEntity.noContent().build();
    }
}
