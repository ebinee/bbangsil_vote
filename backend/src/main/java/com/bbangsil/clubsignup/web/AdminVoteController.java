package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.service.VoteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class AdminVoteController {

    private final VoteService voteService;

    @DeleteMapping("/admin/votes/{id}")
    public ResponseEntity<Void> cancelVote(@PathVariable Long id) {
        voteService.adminCancel(id);
        return ResponseEntity.noContent().build();
    }
}
