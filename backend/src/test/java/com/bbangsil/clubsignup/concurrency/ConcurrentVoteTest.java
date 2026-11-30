package com.bbangsil.clubsignup.concurrency;

import static org.assertj.core.api.Assertions.assertThat;

import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.member.MemberRepository;
import com.bbangsil.clubsignup.domain.member.MemberRole;
import com.bbangsil.clubsignup.domain.poll.Poll;
import com.bbangsil.clubsignup.domain.poll.PollRepository;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
import com.bbangsil.clubsignup.domain.pollitem.PollItemRepository;
import com.bbangsil.clubsignup.domain.vote.VoteRepository;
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
    void concurrentVotesFromDistinctMembers_allSucceedWithoutDuplicates() throws Exception {
        LocalDateTime now = LocalDateTime.now();
        Poll poll = pollRepository.save(new Poll("동시투표", false, false, now.minusHours(1), now.plusHours(1)));
        PollItem item = pollItemRepository.save(new PollItem(poll, "항목", null, 0));

        List<Long> memberIds = createMembers(APPLICANT_COUNT, "distinct");
        AtomicInteger failures = runConcurrently(
                memberIds, memberId -> voteService.vote(poll.getId(), item.getId(), memberId));

        assertThat(failures.get()).isZero();
        assertThat(voteRepository.countByPollItem_Id(item.getId())).isEqualTo(APPLICANT_COUNT);
        assertThat(voteRepository.findWithMemberByPollItemIdOrderByIdAsc(item.getId())).hasSize(APPLICANT_COUNT);
    }

    @Test
    void concurrentDuplicateVotesFromSameMember_onlyOneSucceeds() throws Exception {
        LocalDateTime now = LocalDateTime.now();
        Poll poll = pollRepository.save(new Poll("중복투표", false, false, now.minusHours(1), now.plusHours(1)));
        PollItem item = pollItemRepository.save(new PollItem(poll, "항목", null, 0));
        Member member = memberRepository.save(
                new Member("중복-회원", "DUP-1", "dummy-pin-hash", MemberRole.MEMBER, null));

        int attempts = 30;
        List<Long> memberIds = new ArrayList<>();
        for (int i = 0; i < attempts; i++) {
            memberIds.add(member.getId());
        }
        AtomicInteger failures = runConcurrently(
                memberIds, memberId -> voteService.vote(poll.getId(), item.getId(), memberId));

        assertThat(failures.get()).isEqualTo(attempts - 1);
        assertThat(voteRepository.countByPollItem_Id(item.getId())).isEqualTo(1);
    }

    private AtomicInteger runConcurrently(List<Long> memberIds, VoteAttempt attempt) throws Exception {
        int threadCount = memberIds.size();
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
                    return attempt.vote(memberId);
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
        return failures;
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

    @FunctionalInterface
    private interface VoteAttempt {
        VoteResult vote(Long memberId) throws Exception;
    }
}
