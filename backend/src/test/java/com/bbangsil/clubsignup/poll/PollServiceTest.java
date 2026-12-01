package com.bbangsil.clubsignup.poll;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.poll.PollStatus;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.Vote;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
import com.bbangsil.clubsignup.dto.PollResponse;
import com.bbangsil.clubsignup.dto.UpdatePollRequest;
import com.bbangsil.clubsignup.dto.VoterSummary;
import com.bbangsil.clubsignup.exception.InvalidAdminActionException;
import com.bbangsil.clubsignup.service.PollService;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class PollServiceTest {

    @Autowired
    private PollService pollService;

    @Autowired
    private PollRepository pollRepository;

    @Autowired
    private PollItemRepository pollItemRepository;

    @Autowired
    private VoteRepository voteRepository;

    @Autowired
    private MemberRepository memberRepository;

    private LocalDateTime now;

    @BeforeEach
    void setUp() {
        now = LocalDateTime.now();
    }

    private Member member(String studentId) {
        return memberRepository.save(new Member("회원-" + studentId, studentId, "dummy-pin-hash", MemberRole.MEMBER, null));
    }

    private Poll poll(boolean anonymous) {
        return pollRepository.save(new Poll("투표", anonymous, true, now.minusHours(1), now.plusHours(1)));
    }

    private PollItem item(Poll poll) {
        return pollItemRepository.save(new PollItem(poll, "항목", null, 0));
    }

    private VoterSummary voterFor(PollResponse response, Long memberId) {
        return response.items().get(0).voters().stream()
                .filter(v -> memberId.equals(v.memberId()))
                .findFirst()
                .orElse(null);
    }

    @Test
    void anonymousPoll_exposesOwnMemberIdButStillMasksDisplayName() {
        Poll poll = poll(true);
        PollItem item = item(poll);
        Member me = member("poll-self-1");
        Member other = member("poll-other-1");
        voteRepository.save(new Vote(item, me));
        voteRepository.save(new Vote(item, other));

        List<PollResponse> asMe = pollService.listPublicPolls(me.getId());
        PollResponse response = asMe.stream().filter(p -> p.id().equals(poll.getId())).findFirst().orElseThrow();

        VoterSummary mine = voterFor(response, me.getId());
        assertThat(mine).isNotNull();
        assertThat(mine.displayName()).startsWith("익명");

        boolean otherStillMasked = response.items().get(0).voters().stream()
                .noneMatch(v -> other.getId().equals(v.memberId()));
        assertThat(otherStillMasked).isTrue();
    }

    @Test
    void anonymousPoll_othersSeeEveryoneMasked() {
        Poll poll = poll(true);
        PollItem item = item(poll);
        Member me = member("poll-self-2");
        Member other = member("poll-other-2");
        voteRepository.save(new Vote(item, me));
        voteRepository.save(new Vote(item, other));

        List<PollResponse> asOther = pollService.listPublicPolls(other.getId());
        PollResponse response = asOther.stream().filter(p -> p.id().equals(poll.getId())).findFirst().orElseThrow();

        assertThat(voterFor(response, other.getId())).isNotNull();
        assertThat(voterFor(response, me.getId())).isNull();
        assertThat(response.items().get(0).voters()).allSatisfy(v -> assertThat(v.displayName()).startsWith("익명"));
    }

    @Test
    void nonAnonymousPoll_alwaysExposesRealIdentity() {
        Poll poll = poll(false);
        PollItem item = item(poll);
        Member me = member("poll-real-1");
        voteRepository.save(new Vote(item, me));

        List<PollResponse> asMe = pollService.listPublicPolls(me.getId());
        PollResponse response = asMe.stream().filter(p -> p.id().equals(poll.getId())).findFirst().orElseThrow();
        VoterSummary voter = response.items().get(0).voters().get(0);

        assertThat(voter.memberId()).isEqualTo(me.getId());
        assertThat(voter.displayName()).isEqualTo(me.getName());
        assertThat(voter.voteId()).isNull();
    }

    @Test
    void adminView_exposesRealIdentityAndVoteIdEvenForAnonymousPoll() {
        Poll poll = poll(true);
        PollItem item = item(poll);
        Member someone = member("poll-admin-view-1");
        Vote vote = voteRepository.save(new Vote(item, someone));

        List<PollResponse> asAdmin = pollService.listAllPollsForAdmin();
        PollResponse response = asAdmin.stream().filter(p -> p.id().equals(poll.getId())).findFirst().orElseThrow();
        VoterSummary voter = response.items().get(0).voters().get(0);

        assertThat(voter.memberId()).isEqualTo(someone.getId());
        assertThat(voter.displayName()).isEqualTo(someone.getName());
        assertThat(voter.voteId()).isEqualTo(vote.getId());
    }

    @Test
    void updatePoll_cannotCancelWhenVotesExist() {
        Poll poll = poll(false);
        PollItem item = item(poll);
        voteRepository.save(new Vote(item, member("cancel-blocked-1")));

        UpdatePollRequest cancel = new UpdatePollRequest(null, null, null, PollStatus.CANCELLED);
        assertThatThrownBy(() -> pollService.updatePoll(poll.getId(), cancel))
                .isInstanceOf(InvalidAdminActionException.class);

        assertThat(pollRepository.findById(poll.getId()).orElseThrow().getStatus()).isEqualTo(PollStatus.ACTIVE);
    }

    @Test
    void updatePoll_canCancelWhenNoVotesExist() {
        Poll poll = poll(false);
        item(poll);

        UpdatePollRequest cancel = new UpdatePollRequest(null, null, null, PollStatus.CANCELLED);
        pollService.updatePoll(poll.getId(), cancel);

        assertThat(pollRepository.findById(poll.getId()).orElseThrow().getStatus()).isEqualTo(PollStatus.CANCELLED);
    }
}
