package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.CreatePollRequest;
import com.bbangsil.clubsignup.dto.PollResponse;
import com.bbangsil.clubsignup.dto.UpdatePollRequest;
import com.bbangsil.clubsignup.dto.VoteRequest;
import com.bbangsil.clubsignup.dto.VoteResult;
import com.bbangsil.clubsignup.service.PollService;
import com.bbangsil.clubsignup.service.VoteService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin/polls")
public class AdminPollController {

    private final PollService pollService;
    private final VoteService voteService;

    @GetMapping
    public List<PollResponse> listAllPolls() {
        return pollService.listAllPollsForAdmin();
    }

    @PostMapping
    public ResponseEntity<PollResponse> createPoll(@Valid @RequestBody CreatePollRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(pollService.createPoll(request));
    }

    @PatchMapping("/{id}")
    public PollResponse updatePoll(@PathVariable Long id, @Valid @RequestBody UpdatePollRequest request) {
        return pollService.updatePoll(id, request);
    }

    @PostMapping("/{pollId}/items/{itemId}/votes")
    public ResponseEntity<VoteResult> addVote(
            @PathVariable Long pollId, @PathVariable Long itemId, @Valid @RequestBody VoteRequest request) {
        VoteResult result = voteService.adminAddVote(pollId, itemId, request.memberId());
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }
}
