package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.poll.PollStatus;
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
import com.bbangsil.clubsignup.exception.InvalidAdminActionException;
import com.bbangsil.clubsignup.exception.PollNotFoundException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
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

        return toResponse(poll, true, null);
    }

    @Transactional
    public PollResponse updatePoll(Long pollId, UpdatePollRequest request) {
        Poll poll = pollRepository.findByIdForUpdate(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        // 투표 취소는 vote 행을 남긴 채 그냥 화면에서 숨기는 것뿐이라, 이미 투표한
        // 사람이 있으면 그 사람들의 신청이 아무 설명 없이 사라진 것처럼 보인다.
        // 그런 포괄 취소는 막고, 개별 투표 취소(AdminVoteController)만 허용한다.
        if (request.status() == PollStatus.CANCELLED && voteRepository.existsByPollItem_Poll_Id(pollId)) {
            throw new InvalidAdminActionException("이미 투표한 사람이 있는 투표는 취소할 수 없습니다");
        }
        poll.update(request.title(), request.opensAt(), request.closesAt(), request.status());
        return toResponse(poll, true, null);
    }

    @Transactional(readOnly = true)
    public List<PollResponse> listPublicPolls(Long requesterId) {
        LocalDateTime now = LocalDateTime.now(clock);
        return pollRepository.findAllByOrderByOpensAtDesc().stream()
                .filter(poll -> poll.isPublishedAt(now))
                .map(poll -> toResponse(poll, false, requesterId))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PollResponse> listAllPollsForAdmin() {
        return pollRepository.findAllByOrderByOpensAtDesc().stream()
                .map(poll -> toResponse(poll, true, null))
                .toList();
    }

    private PollResponse toResponse(Poll poll, boolean exposeIdentity, Long requesterId) {
        List<PollItemResponse> itemResponses = new ArrayList<>();
        for (PollItem item : pollItemRepository.findByPoll_IdOrderByDisplayOrderAsc(poll.getId())) {
            itemResponses.add(new PollItemResponse(
                    item.getId(),
                    item.getLabel(),
                    item.getItemDate(),
                    toVoterSummaries(item, poll.isAnonymous(), exposeIdentity, requesterId)));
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

    private List<VoterSummary> toVoterSummaries(
            PollItem item, boolean anonymous, boolean exposeIdentity, Long requesterId) {
        boolean maskNames = anonymous && !exposeIdentity;
        List<Vote> votes = voteRepository.findWithMemberByPollItemIdOrderByIdAsc(item.getId());
        List<VoterSummary> summaries = new ArrayList<>();
        int position = 1;
        for (Vote vote : votes) {
            Long voterId = vote.getMember().getId();
            boolean isSelf = Objects.equals(requesterId, voterId);
            // 익명 투표에서도 본인 투표의 memberId만은 그대로 노출한다 — 그래야 프론트가 "내 투표
            // 취소" 버튼을 어디에 붙일지 알 수 있다. displayName은 본인에게도 여전히 마스킹해
            // 익명성 자체는 깨지 않는다(다른 사람에게는 당연히 누구 건지 안 보임).
            Long memberId = (maskNames && !isSelf) ? null : voterId;
            String displayName = maskNames ? "익명" + position : vote.getMember().getName();
            // 이모지도 이름과 같은 기준으로 마스킹한다 — 마스킹 안 하면 이름은 가려도
            // 특이한 이모지로 누군지 알아볼 수 있어서 익명성이 깨진다.
            String emoji = maskNames ? null : vote.getMember().getDisplayEmoji();
            // voteId는 관리자 조회에서만 내려준다 — 회원용 취소는 pollId+itemId 기반 엔드포인트를
            // 이미 쓰고 있어서 필요 없고, 괜히 더 노출할 이유가 없다.
            Long voteId = exposeIdentity ? vote.getId() : null;
            summaries.add(new VoterSummary(voteId, memberId, displayName, emoji, position, vote.getCreatedAt()));
            position++;
        }
        return summaries;
    }
}
