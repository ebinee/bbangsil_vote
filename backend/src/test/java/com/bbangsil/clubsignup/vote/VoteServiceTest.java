package com.bbangsil.clubsignup.vote;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.dto.VoteResult;
import com.bbangsil.clubsignup.exception.DuplicateVoteException;
import com.bbangsil.clubsignup.exception.PollNotOpenException;
import com.bbangsil.clubsignup.exception.VoteNotFoundException;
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

    private Poll poll(boolean multiSelect) {
        return pollRepository.save(new Poll("투표", false, multiSelect, now.minusHours(1), now.plusHours(1)));
    }

    private PollItem item(Poll poll, String label, int order) {
        return pollItemRepository.save(new PollItem(poll, label, null, order));
    }

    @Test
    void vote_hasNoCapacityLimit_everyoneConfirmed() {
        Poll poll = poll(false);
        PollItem item = item(poll, "자유의견", 0);

        for (int i = 0; i < 20; i++) {
            Member m = member("none-" + i);
            VoteResult result = voteService.vote(poll.getId(), item.getId(), m.getId());
            assertThat(result.position()).isEqualTo(i + 1);
        }
    }

    @Test
    void duplicateVoteOnSameItem_isRejected() {
        Poll poll = poll(false);
        PollItem item = item(poll, "항목", 0);
        Member m1 = member("2007");
        voteService.vote(poll.getId(), item.getId(), m1.getId());

        assertThatThrownBy(() -> voteService.vote(poll.getId(), item.getId(), m1.getId()))
                .isInstanceOf(DuplicateVoteException.class);
    }

    @Test
    void singleSelect_rejectsVotingOnSecondItem() {
        Poll poll = poll(false);
        PollItem itemA = item(poll, "A", 0);
        PollItem itemB = item(poll, "B", 1);
        Member m1 = member("2008");
        voteService.vote(poll.getId(), itemA.getId(), m1.getId());

        assertThatThrownBy(() -> voteService.vote(poll.getId(), itemB.getId(), m1.getId()))
                .isInstanceOf(DuplicateVoteException.class);
    }

    @Test
    void cancel_allowsRevote_asNewEntryAtBackOfQueue() {
        Poll poll = poll(false);
        PollItem item = item(poll, "항목", 0);
        Member m1 = member("2009");
        Member m2 = member("2010");
        voteService.vote(poll.getId(), item.getId(), m1.getId());
        voteService.vote(poll.getId(), item.getId(), m2.getId());

        voteService.cancel(poll.getId(), item.getId(), m1.getId());
        assertThat(voteRepository.findByPollItem_IdAndMember_Id(item.getId(), m1.getId())).isEmpty();

        VoteResult revote = voteService.vote(poll.getId(), item.getId(), m1.getId());
        assertThat(revote.position()).isEqualTo(2);
    }

    @Test
    void cancel_doesNotShiftOtherItemsOrder() {
        // 카톡 투표에서 화수목 -> 화수로 바꾸면 화/수 순서가 밀리던 문제: 항목별로 투표가
        // 독립적으로 저장/정렬되므로 목요일 취소가 화/수 순서에 영향을 주면 안 된다.
        Poll poll = poll(true);
        PollItem tue = item(poll, "화", 0);
        PollItem wed = item(poll, "수", 1);
        PollItem thu = item(poll, "목", 2);
        Member m1 = member("3001");
        Member m2 = member("3002");

        voteService.vote(poll.getId(), tue.getId(), m1.getId());
        voteService.vote(poll.getId(), wed.getId(), m1.getId());
        voteService.vote(poll.getId(), thu.getId(), m1.getId());

        VoteResult tueBefore = voteService.vote(poll.getId(), tue.getId(), m2.getId());
        VoteResult wedBefore = voteService.vote(poll.getId(), wed.getId(), m2.getId());

        voteService.cancel(poll.getId(), thu.getId(), m1.getId());

        var tueVote = voteRepository.findByPollItem_IdAndMember_Id(tue.getId(), m2.getId()).orElseThrow();
        var wedVote = voteRepository.findByPollItem_IdAndMember_Id(wed.getId(), m2.getId()).orElseThrow();
        assertThat(voteRepository.countByPollItem_Id(tue.getId())).isEqualTo(2);
        assertThat(voteRepository.countByPollItem_Id(wed.getId())).isEqualTo(2);
        assertThat(voteRepository.countByPollItem_Id(thu.getId())).isEqualTo(0);
        assertThat(tueVote.getId()).isNotNull();
        assertThat(wedVote.getId()).isNotNull();
        assertThat(tueBefore.position()).isEqualTo(2);
        assertThat(wedBefore.position()).isEqualTo(2);
    }

    @Test
    void cancel_nonexistentVote_throwsNotFound() {
        Poll poll = poll(false);
        PollItem item = item(poll, "항목", 0);
        Member m1 = member("2020");

        assertThatThrownBy(() -> voteService.cancel(poll.getId(), item.getId(), m1.getId()))
                .isInstanceOf(VoteNotFoundException.class);
    }

    @Test
    void vote_rejectedBeforeOpen() {
        LocalDateTime future = now.plusDays(1);
        Poll notYetOpen = pollRepository.save(new Poll("미래 투표", false, false, future, future.plusHours(2)));
        PollItem item = item(notYetOpen, "항목", 0);
        Member m1 = member("2013");

        assertThatThrownBy(() -> voteService.vote(notYetOpen.getId(), item.getId(), m1.getId()))
                .isInstanceOf(PollNotOpenException.class);
    }

    @Test
    void vote_rejectedAfterClose() {
        LocalDateTime past = now.minusDays(1);
        Poll closed = pollRepository.save(new Poll("종료된 투표", false, false, past.minusHours(2), past));
        PollItem item = item(closed, "항목", 0);
        Member m1 = member("2014");

        assertThatThrownBy(() -> voteService.vote(closed.getId(), item.getId(), m1.getId()))
                .isInstanceOf(PollNotOpenException.class);
    }
}
