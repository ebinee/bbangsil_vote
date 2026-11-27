package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollCapacityMode;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.Vote;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.domain.vote.VoteStatus;
import com.bbangsil.clubsignup.dto.VoteResult;
import com.bbangsil.clubsignup.exception.AlreadyCancelledVoteException;
import com.bbangsil.clubsignup.exception.DuplicateVoteException;
import com.bbangsil.clubsignup.exception.MemberNotFoundException;
import com.bbangsil.clubsignup.exception.PollItemNotFoundException;
import com.bbangsil.clubsignup.exception.PollNotFoundException;
import com.bbangsil.clubsignup.exception.PollNotOpenException;
import com.bbangsil.clubsignup.exception.VoteNotFoundException;
import java.time.Clock;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class VoteService {

    private final PollRepository pollRepository;
    private final PollItemRepository pollItemRepository;
    private final VoteRepository voteRepository;
    private final MemberRepository memberRepository;
    private final AuditLogRepository auditLogRepository;
    private final Clock clock;

    // READ_COMMITTED: MySQL REPEATABLE READ(기본값)는 트랜잭션의 "첫 일반 SELECT 시점" 스냅샷을
    // 이후의 모든 일반 SELECT가 공유한다. PESSIMISTIC_WRITE로 행을 잠근 뒤 실행하는 COUNT 쿼리가
    // 락 획득 이전의 오래된 스냅샷을 보게 되면 정원 계산이 깨지므로, 락 획득 후의 COUNT가 항상
    // 최신 커밋을 보도록 READ_COMMITTED를 명시한다.
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public VoteResult vote(Long pollId, Long itemId, Long memberId) {
        return doVote(pollId, itemId, memberId, true);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public VoteResult adminAddVote(Long pollId, Long itemId, Long memberId) {
        return doVote(pollId, itemId, memberId, false);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void cancel(Long pollId, Long itemId, Long memberId) {
        Poll poll = pollRepository.findById(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        PollItem item = lockForMode(poll, itemId);

        Vote vote = voteRepository
                .findByPollItem_IdAndMember_Id(itemId, memberId)
                .orElseThrow(() -> new VoteNotFoundException(pollId, itemId, memberId));

        cancelAndPromote(poll, item, vote);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void adminCancel(Long voteId) {
        Long itemId = voteRepository.findPollItemIdById(voteId).orElseThrow(() -> new VoteNotFoundException(voteId));
        PollItem plainItem = pollItemRepository.findById(itemId).orElseThrow(() -> new VoteNotFoundException(voteId));
        Long pollId = plainItem.getPoll().getId();

        Poll poll = pollRepository.findById(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        PollItem item = lockForMode(poll, itemId);

        Vote vote = voteRepository.findById(voteId).orElseThrow(() -> new VoteNotFoundException(voteId));

        cancelAndPromote(poll, item, vote);
    }

    private VoteResult doVote(Long pollId, Long itemId, Long memberId, boolean enforceOpenWindow) {
        Poll poll = pollRepository.findById(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        PollItem item = lockForMode(poll, itemId);

        Member member = memberRepository.findById(memberId).orElseThrow(() -> new MemberNotFoundException(memberId));

        if (enforceOpenWindow && !poll.isOpenAt(LocalDateTime.now(clock))) {
            throw new PollNotOpenException(pollId);
        }

        if (voteRepository.findByPollItem_IdAndMember_Id(itemId, memberId).isPresent()) {
            throw new DuplicateVoteException("이미 이 항목에 투표(또는 취소)했습니다: item=" + itemId + ", member=" + memberId);
        }

        if (!poll.isMultiSelect()
                && voteRepository.existsByPollItem_Poll_IdAndMember_IdAndStatusNot(pollId, memberId, VoteStatus.CANCELLED)) {
            throw new DuplicateVoteException("복수선택이 불가능한 투표입니다. 이미 다른 항목에 투표했습니다: poll=" + pollId);
        }

        VoteDecision decision = decide(poll, item);
        Vote vote = decision.confirmed ? Vote.confirmed(item, member) : Vote.waitlisted(item, member);
        voteRepository.save(vote);
        auditLogRepository.save(AuditLog.of(member, "VOTE_" + vote.getStatus(), "pollItem:" + itemId));

        return new VoteResult(vote.getStatus(), decision.position);
    }

    private PollItem lockForMode(Poll poll, Long itemId) {
        if (poll.getCapacityMode() == PollCapacityMode.TOTAL) {
            pollRepository.findByIdForUpdate(poll.getId()).orElseThrow(() -> new PollNotFoundException(poll.getId()));
            return pollItemRepository
                    .findById(itemId)
                    .filter(i -> i.getPoll().getId().equals(poll.getId()))
                    .orElseThrow(() -> new PollItemNotFoundException(poll.getId(), itemId));
        }
        return pollItemRepository
                .findByIdForUpdate(itemId)
                .filter(i -> i.getPoll().getId().equals(poll.getId()))
                .orElseThrow(() -> new PollItemNotFoundException(poll.getId(), itemId));
    }

    private VoteDecision decide(Poll poll, PollItem item) {
        switch (poll.getCapacityMode()) {
            case NONE -> {
                long confirmedCount = voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.CONFIRMED);
                return new VoteDecision(true, (int) confirmedCount + 1);
            }
            case PER_ITEM -> {
                return decideAgainstCap(
                        item.getCapacity(),
                        voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.CONFIRMED),
                        voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.WAITLISTED));
            }
            case UNIFORM_PER_ITEM -> {
                return decideAgainstCap(
                        poll.getCapacityValue(),
                        voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.CONFIRMED),
                        voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.WAITLISTED));
            }
            case TOTAL -> {
                return decideAgainstCap(
                        poll.getCapacityValue(),
                        voteRepository.countByPollItem_Poll_IdAndStatus(poll.getId(), VoteStatus.CONFIRMED),
                        voteRepository.countByPollItem_Poll_IdAndStatus(poll.getId(), VoteStatus.WAITLISTED));
            }
            default -> throw new IllegalStateException("Unknown capacity mode: " + poll.getCapacityMode());
        }
    }

    private VoteDecision decideAgainstCap(Integer capacity, long confirmedCount, long waitlistCount) {
        if (confirmedCount < capacity) {
            return new VoteDecision(true, (int) confirmedCount + 1);
        }
        return new VoteDecision(false, (int) waitlistCount + 1);
    }

    private void cancelAndPromote(Poll poll, PollItem item, Vote vote) {
        if (vote.getStatus() == VoteStatus.CANCELLED) {
            throw new AlreadyCancelledVoteException(item.getId(), vote.getMember().getId());
        }

        boolean wasConfirmed = vote.getStatus() == VoteStatus.CONFIRMED;
        vote.cancel();
        auditLogRepository.save(AuditLog.of(vote.getMember(), "VOTE_CANCELLED", "pollItem:" + item.getId()));

        if (wasConfirmed && poll.getCapacityMode() != PollCapacityMode.NONE) {
            var promoted = poll.getCapacityMode() == PollCapacityMode.TOTAL
                    ? voteRepository.findFirstByPollItem_Poll_IdAndStatusOrderByIdAsc(poll.getId(), VoteStatus.WAITLISTED)
                    : voteRepository.findFirstByPollItem_IdAndStatusOrderByIdAsc(item.getId(), VoteStatus.WAITLISTED);

            promoted.ifPresent(p -> {
                p.promoteToConfirmed();
                auditLogRepository.save(
                        AuditLog.of(p.getMember(), "VOTE_PROMOTED", "pollItem:" + p.getPollItem().getId()));
            });
        }
    }

    private record VoteDecision(boolean confirmed, int position) {
    }
}
