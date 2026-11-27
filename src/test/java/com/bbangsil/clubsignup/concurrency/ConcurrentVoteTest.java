package com.bbangsil.clubsignup.concurrency;

import static org.assertj.core.api.Assertions.assertThat;

import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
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
import com.bbangsil.clubsignup.service.VoteService;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class ConcurrentVoteTest {

    private static final int CAPACITY = 6;
    private static final int APPLICANT_COUNT = 150;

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

    @Autowired
    private AuditLogRepository auditLogRepository;

    @AfterEach
    void cleanUp() {
        auditLogRepository.deleteAll();
        voteRepository.deleteAll();
        pollItemRepository.deleteAll();
        pollRepository.deleteAll();
        memberRepository.deleteAll();
    }

    @Test
    void perItemCapacityIsNeverExceededUnderConcurrentVotes() throws Exception {
        LocalDateTime now = LocalDateTime.now();
        Poll poll = pollRepository.save(
                new Poll("동시투표", false, false, PollCapacityMode.PER_ITEM, null, now.minusHours(1), now.plusHours(1)));
        PollItem item = pollItemRepository.save(new PollItem(poll, "항목", null, CAPACITY, 0));

        runConcurrentVotes(poll.getId(), item.getId());

        long confirmed = voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.CONFIRMED);
        long waitlisted = voteRepository.countByPollItem_IdAndStatus(item.getId(), VoteStatus.WAITLISTED);
        assertThat(confirmed).isEqualTo(CAPACITY);
        assertThat(waitlisted).isEqualTo(APPLICANT_COUNT - CAPACITY);
    }

    @Test
    void totalCapacityIsNeverExceededAcrossItemsUnderConcurrentVotes() throws Exception {
        LocalDateTime now = LocalDateTime.now();
        Poll poll = pollRepository.save(
                new Poll("동시투표-total", false, true, PollCapacityMode.TOTAL, CAPACITY, now.minusHours(1), now.plusHours(1)));
        PollItem itemA = pollItemRepository.save(new PollItem(poll, "A", null, null, 0));
        PollItem itemB = pollItemRepository.save(new PollItem(poll, "B", null, null, 1));

        List<Long> memberIds = createMembers(APPLICANT_COUNT, "total");
        int threadCount = APPLICANT_COUNT;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch readyLatch = new CountDownLatch(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        AtomicInteger failures = new AtomicInteger();

        List<Future<VoteResult>> futures = new ArrayList<>();
        int index = 0;
        for (Long memberId : memberIds) {
            Long itemId = (index++ % 2 == 0) ? itemA.getId() : itemB.getId();
            futures.add(executor.submit(() -> {
                readyLatch.countDown();
                startLatch.await();
                try {
                    return voteService.vote(poll.getId(), itemId, memberId);
                } catch (RuntimeException ex) {
                    failures.incrementAndGet();
                    return null;
                }
            }));
        }

        readyLatch.await(10, TimeUnit.SECONDS);
        startLatch.countDown();
        for (Future<VoteResult> future : futures) {
            future.get(60, TimeUnit.SECONDS);
        }
        executor.shutdown();

        assertThat(failures.get()).isZero();

        long confirmed = voteRepository.countByPollItem_Poll_IdAndStatus(poll.getId(), VoteStatus.CONFIRMED);
        long waitlisted = voteRepository.countByPollItem_Poll_IdAndStatus(poll.getId(), VoteStatus.WAITLISTED);
        assertThat(confirmed).isEqualTo(CAPACITY);
        assertThat(waitlisted).isEqualTo(APPLICANT_COUNT - CAPACITY);
    }

    private void runConcurrentVotes(Long pollId, Long itemId) throws Exception {
        List<Long> memberIds = createMembers(APPLICANT_COUNT, "peritem");
        int threadCount = APPLICANT_COUNT;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch readyLatch = new CountDownLatch(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        AtomicInteger failures = new AtomicInteger();

        List<Future<VoteResult>> futures = new ArrayList<>();
        for (Long memberId : memberIds) {
            futures.add(executor.submit(() -> {
                readyLatch.countDown();
                startLatch.await();
                try {
                    return voteService.vote(pollId, itemId, memberId);
                } catch (RuntimeException ex) {
                    failures.incrementAndGet();
                    return null;
                }
            }));
        }

        readyLatch.await(10, TimeUnit.SECONDS);
        startLatch.countDown();
        for (Future<VoteResult> future : futures) {
            future.get(60, TimeUnit.SECONDS);
        }
        executor.shutdown();

        assertThat(failures.get()).isZero();
    }

    private List<Long> createMembers(int count, String prefix) {
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            Member member = memberRepository.save(
                    new Member("동시-" + prefix + "-" + i, "CONCUR-" + prefix + "-" + i, "dummy-pin-hash", MemberRole.MEMBER, null));
            ids.add(member.getId());
        }
        return ids;
    }
}
