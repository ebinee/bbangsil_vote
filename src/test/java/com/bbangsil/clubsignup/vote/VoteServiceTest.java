package com.bbangsil.clubsignup.vote;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollCapacityMode;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.domain.vote.VoteStatus;
import com.bbangsil.clubsignup.dto.VoteResult;
import com.bbangsil.clubsignup.exception.DuplicateVoteException;
import com.bbangsil.clubsignup.exception.PollNotOpenException;
import com.bbangsil.clubsignup.service.VoteService;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class VoteServiceTest {

    @Autowired
    private VoteService voteService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private PollRepository pollRepository;

    @Autowired
    private PollItemRepository pollItemRepository;

    @Autowired
    private VoteRepository voteRepository;

    private LocalDateTime now;

    @BeforeEach
    void setUp() {
        now = LocalDateTime.now();
    }

    private Member member(String studentId) {
        return memberRepository.save(new Member("회원-" + studentId, studentId, "dummy-pin-hash", MemberRole.MEMBER, null));
    }

    private Poll poll(PollCapacityMode mode, Integer capacityValue, boolean multiSelect) {
        return pollRepository.save(
                new Poll("투표-" + mode, false, multiSelect, mode, capacityValue, now.minusHours(1), now.plusHours(1)));
    }

    private PollItem item(Poll poll, String label, Integer capacity, int order) {
        return pollItemRepository.save(new PollItem(poll, label, null, capacity, order));
    }

    @Test
    void perItem_confirmsWithinCapacity_andWaitlistsBeyond() {
        Poll poll = poll(PollCapacityMode.PER_ITEM, null, false);
        PollItem item = item(poll, "월요일", 2, 0);
        Member m1 = member("2001");
        Member m2 = member("2002");
        Member m3 = member("2003");

        VoteResult r1 = voteService.vote(poll.getId(), item.getId(), m1.getId());
        VoteResult r2 = voteService.vote(poll.getId(), item.getId(), m2.getId());
        VoteResult r3 = voteService.vote(poll.getId(), item.getId(), m3.getId());

        assertThat(r1.status()).isEqualTo(VoteStatus.CONFIRMED);
        assertThat(r2.status()).isEqualTo(VoteStatus.CONFIRMED);
        assertThat(r3.status()).isEqualTo(VoteStatus.WAITLISTED);
        assertThat(r3.position()).isEqualTo(1);
    }

    @Test
    void total_sharesCapacityAcrossItems() {
        Poll poll = poll(PollCapacityMode.TOTAL, 2, true);
        PollItem itemA = item(poll, "A", null, 0);
        PollItem itemB = item(poll, "B", null, 1);
        Member m1 = member("2004");
        Member m2 = member("2005");
        Member m3 = member("2006");

        VoteResult r1 = voteService.vote(poll.getId(), itemA.getId(), m1.getId());
        VoteResult r2 = voteService.vote(poll.getId(), itemB.getId(), m2.getId());
        VoteResult r3 = voteService.vote(poll.getId(), itemA.getId(), m3.getId());

        assertThat(r1.status()).isEqualTo(VoteStatus.CONFIRMED);
        assertThat(r2.status()).isEqualTo(VoteStatus.CONFIRMED);
        assertThat(r3.status()).isEqualTo(VoteStatus.WAITLISTED);
    }

    @Test
    void none_hasNoCapacityLimit() {
        Poll poll = poll(PollCapacityMode.NONE, null, false);
        PollItem item = item(poll, "자유의견", null, 0);

        for (int i = 0; i < 20; i++) {
            Member m = member("none-" + i);
            VoteResult result = voteService.vote(poll.getId(), item.getId(), m.getId());
            assertThat(result.status()).isEqualTo(VoteStatus.CONFIRMED);
        }
    }

    @Test
    void duplicateVoteOnSameItem_isRejected() {
        Poll poll = poll(PollCapacityMode.PER_ITEM, null, false);
        PollItem item = item(poll, "항목", 5, 0);
        Member m1 = member("2007");
        voteService.vote(poll.getId(), item.getId(), m1.getId());

        assertThatThrownBy(() -> voteService.vote(poll.getId(), item.getId(), m1.getId()))
                .isInstanceOf(DuplicateVoteException.class);
    }

    @Test
    void singleSelect_rejectsVotingOnSecondItem() {
        Poll poll = poll(PollCapacityMode.PER_ITEM, null, false);
        PollItem itemA = item(poll, "A", 5, 0);
        PollItem itemB = item(poll, "B", 5, 1);
        Member m1 = member("2008");
        voteService.vote(poll.getId(), itemA.getId(), m1.getId());

        assertThatThrownBy(() -> voteService.vote(poll.getId(), itemB.getId(), m1.getId()))
                .isInstanceOf(DuplicateVoteException.class);
    }

    @Test
    void cancel_promotesEarliestWaitlisted_perItem() {
        Poll poll = poll(PollCapacityMode.PER_ITEM, null, false);
        PollItem item = item(poll, "항목", 1, 0);
        Member m1 = member("2009");
        Member m2 = member("2010");
        voteService.vote(poll.getId(), item.getId(), m1.getId());
        VoteResult waitlisted = voteService.vote(poll.getId(), item.getId(), m2.getId());
        assertThat(waitlisted.status()).isEqualTo(VoteStatus.WAITLISTED);

        voteService.cancel(poll.getId(), item.getId(), m1.getId());

        var promoted = voteRepository.findByPollItem_IdAndMember_Id(item.getId(), m2.getId()).orElseThrow();
        assertThat(promoted.getStatus()).isEqualTo(VoteStatus.CONFIRMED);
    }

    @Test
    void cancel_promotesEarliestWaitlisted_total() {
        Poll poll = poll(PollCapacityMode.TOTAL, 1, true);
        PollItem itemA = item(poll, "A", null, 0);
        PollItem itemB = item(poll, "B", null, 1);
        Member m1 = member("2011");
        Member m2 = member("2012");
        voteService.vote(poll.getId(), itemA.getId(), m1.getId());
        VoteResult waitlisted = voteService.vote(poll.getId(), itemB.getId(), m2.getId());
        assertThat(waitlisted.status()).isEqualTo(VoteStatus.WAITLISTED);

        voteService.cancel(poll.getId(), itemA.getId(), m1.getId());

        var promoted = voteRepository.findByPollItem_IdAndMember_Id(itemB.getId(), m2.getId()).orElseThrow();
        assertThat(promoted.getStatus()).isEqualTo(VoteStatus.CONFIRMED);
    }

    @Test
    void vote_rejectedBeforeOpen() {
        LocalDateTime future = now.plusDays(1);
        Poll notYetOpen = pollRepository.save(
                new Poll("미래 투표", false, false, PollCapacityMode.NONE, null, future, future.plusHours(2)));
        PollItem item = item(notYetOpen, "항목", null, 0);
        Member m1 = member("2013");

        assertThatThrownBy(() -> voteService.vote(notYetOpen.getId(), item.getId(), m1.getId()))
                .isInstanceOf(PollNotOpenException.class);
    }

    @Test
    void vote_rejectedAfterClose() {
        LocalDateTime past = now.minusDays(1);
        Poll closed = pollRepository.save(
                new Poll("종료된 투표", false, false, PollCapacityMode.NONE, null, past.minusHours(2), past));
        PollItem item = item(closed, "항목", null, 0);
        Member m1 = member("2014");

        assertThatThrownBy(() -> voteService.vote(closed.getId(), item.getId(), m1.getId()))
                .isInstanceOf(PollNotOpenException.class);
    }
}
