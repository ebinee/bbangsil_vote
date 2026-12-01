package com.bbangsil.clubsignup.domain.vote;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VoteRepository extends JpaRepository<Vote, Long> {

    Optional<Vote> findByPollItem_IdAndMember_Id(Long pollItemId, Long memberId);

    long countByPollItem_Id(Long pollItemId);

    boolean existsByPollItem_Poll_IdAndMember_Id(Long pollId, Long memberId);

    boolean existsByPollItem_Poll_Id(Long pollId);

    // 테스트 검증용. 응답 조립에는 쓰지 말 것(항목마다 호출하면 N+1) — findWithMemberByPollItemIdIn 사용.
    @Query("select v from Vote v join fetch v.member where v.pollItem.id = :pollItemId order by v.id asc")
    List<Vote> findWithMemberByPollItemIdOrderByIdAsc(@Param("pollItemId") Long pollItemId);

    // 여러 항목의 투표를 투표자와 함께 한 번에 가져온다(N+1 방지). id 오름차순이라 항목별로
    // 나눠 담아도 기존 단건 조회와 같은 순서가 유지된다.
    @Query("select v from Vote v join fetch v.member where v.pollItem.id in :pollItemIds order by v.id asc")
    List<Vote> findWithMemberByPollItemIdIn(@Param("pollItemIds") Collection<Long> pollItemIds);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Vote v where v.member.id in :memberIds")
    int deleteByMemberIds(@Param("memberIds") List<Long> memberIds);

    @Query("select v.pollItem.id from Vote v where v.id = :id")
    Optional<Long> findPollItemIdById(@Param("id") Long id);
}
