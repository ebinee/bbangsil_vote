package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.Vote;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.dto.VoteResult;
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
    // 이후의 모든 일반 SELECT가 공유한다. PollItem 행을 잠근 뒤 실행하는 중복 투표 체크 쿼리가
    // 락 획득 이전의 오래된 스냅샷을 보면 동시 투표 시 중복이 생길 수 있으므로, 락 획득 후의
    // 조회가 항상 최신 커밋을 보도록 READ_COMMITTED를 명시한다.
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
        lockItem(poll, itemId);

        Vote vote = voteRepository
                .findByPollItem_IdAndMember_Id(itemId, memberId)
                .orElseThrow(() -> new VoteNotFoundException(pollId, itemId, memberId));

        doCancel(vote);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void adminCancel(Long voteId) {
        Long itemId = voteRepository.findPollItemIdById(voteId).orElseThrow(() -> new VoteNotFoundException(voteId));
        PollItem plainItem = pollItemRepository.findById(itemId).orElseThrow(() -> new VoteNotFoundException(voteId));
        Long pollId = plainItem.getPoll().getId();

        Poll poll = pollRepository.findById(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        lockItem(poll, itemId);

        Vote vote = voteRepository.findById(voteId).orElseThrow(() -> new VoteNotFoundException(voteId));

        doCancel(vote);
    }

    private VoteResult doVote(Long pollId, Long itemId, Long memberId, boolean enforceOpenWindow) {
        Poll poll = pollRepository.findById(pollId).orElseThrow(() -> new PollNotFoundException(pollId));
        PollItem item = lockItem(poll, itemId);

        Member member = memberRepository.findById(memberId).orElseThrow(() -> new MemberNotFoundException(memberId));

        if (enforceOpenWindow && !poll.isOpenAt(LocalDateTime.now(clock))) {
            throw new PollNotOpenException(pollId);
        }

        if (voteRepository.findByPollItem_IdAndMember_Id(itemId, memberId).isPresent()) {
            throw new DuplicateVoteException("이미 이 항목에 투표했습니다: item=" + itemId + ", member=" + memberId);
        }

        if (!poll.isMultiSelect() && voteRepository.existsByPollItem_Poll_IdAndMember_Id(pollId, memberId)) {
            throw new DuplicateVoteException("복수선택이 불가능한 투표입니다. 이미 다른 항목에 투표했습니다: poll=" + pollId);
        }

        int position = (int) voteRepository.countByPollItem_Id(itemId) + 1;
        Vote vote = voteRepository.save(new Vote(item, member));
        auditLogRepository.save(AuditLog.of(member, "VOTE", "pollItem:" + itemId));

        return new VoteResult(position);
    }

    private PollItem lockItem(Poll poll, Long itemId) {
        return pollItemRepository
                .findByIdForUpdate(itemId)
                .filter(i -> i.getPoll().getId().equals(poll.getId()))
                .orElseThrow(() -> new PollItemNotFoundException(poll.getId(), itemId));
    }

    private void doCancel(Vote vote) {
        auditLogRepository.save(AuditLog.of(vote.getMember(), "VOTE_CANCELLED", "pollItem:" + vote.getPollItem().getId()));
        voteRepository.delete(vote);
    }
}
