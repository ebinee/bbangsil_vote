package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.Vote;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.dto.CreatePollRequest;
import com.bbangsil.clubsignup.dto.PollItemRequest;
import com.bbangsil.clubsignup.dto.PollItemResponse;
import com.bbangsil.clubsignup.dto.PollResponse;
import com.bbangsil.clubsignup.dto.UpdatePollRequest;
import com.bbangsil.clubsignup.dto.VoterSummary;
import com.bbangsil.clubsignup.exception.PollNotFoundException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PollService {

    private final PollRepository pollRepository;
    private final PollItemRepository pollItemRepository;
    private final VoteRepository voteRepository;
    private final Clock clock;

    @Transactional
    public PollResponse createPoll(CreatePollRequest request) {
        Poll poll = new Poll(
                request.title(), request.anonymous(), request.multiSelect(), request.opensAt(), request.closesAt());
        pollRepository.save(poll);

        int order = 0;
        for (PollItemRequest itemRequest : request.items()) {
            pollItemRepository.save(new PollItem(poll, itemRequest.label(), itemRequest.itemDate(), order++));
        }

        return toResponse(poll, true);
    }

    @Transactional
    public PollResponse updatePoll(Long pollId, UpdatePollRequest request) {
        Poll poll = pollRepository.findByIdForUpdate(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        poll.update(request.title(), request.opensAt(), request.closesAt(), request.status());
        return toResponse(poll, true);
    }

    @Transactional(readOnly = true)
    public List<PollResponse> listPublicPolls() {
        LocalDateTime now = LocalDateTime.now(clock);
        return pollRepository.findAllByOrderByOpensAtDesc().stream()
                .filter(poll -> poll.isPublishedAt(now))
                .map(poll -> toResponse(poll, false))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PollResponse> listAllPollsForAdmin() {
        return pollRepository.findAllByOrderByOpensAtDesc().stream()
                .map(poll -> toResponse(poll, true))
                .toList();
    }

    private PollResponse toResponse(Poll poll, boolean exposeIdentity) {
        boolean mask = !exposeIdentity && poll.isAnonymous();
        List<PollItemResponse> itemResponses = new ArrayList<>();
        for (PollItem item : pollItemRepository.findByPoll_IdOrderByDisplayOrderAsc(poll.getId())) {
            itemResponses.add(new PollItemResponse(
                    item.getId(), item.getLabel(), item.getItemDate(), toVoterSummaries(item, mask)));
        }

        return new PollResponse(
                poll.getId(),
                poll.getTitle(),
                poll.isAnonymous(),
                poll.isMultiSelect(),
                poll.getOpensAt(),
                poll.getClosesAt(),
                poll.getStatus(),
                itemResponses);
    }

    private List<VoterSummary> toVoterSummaries(PollItem item, boolean mask) {
        List<Vote> votes = voteRepository.findWithMemberByPollItemIdOrderByIdAsc(item.getId());
        List<VoterSummary> summaries = new ArrayList<>();
        int position = 1;
        for (Vote vote : votes) {
            Long memberId = mask ? null : vote.getMember().getId();
            String displayName = mask ? "익명" + position : vote.getMember().getName();
            summaries.add(new VoterSummary(memberId, displayName, position, vote.getCreatedAt()));
            position++;
        }
        return summaries;
    }
}
