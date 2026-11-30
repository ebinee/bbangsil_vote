package com.bbangsil.clubsignup.domain.vote;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VoteRepository extends JpaRepository<Vote, Long> {

    Optional<Vote> findByPollItem_IdAndMember_Id(Long pollItemId, Long memberId);

    long countByPollItem_Id(Long pollItemId);

    boolean existsByPollItem_Poll_IdAndMember_Id(Long pollId, Long memberId);

    @Query("select v from Vote v join fetch v.member where v.pollItem.id = :pollItemId order by v.id asc")
    List<Vote> findWithMemberByPollItemIdOrderByIdAsc(@Param("pollItemId") Long pollItemId);

    @Query("select v.pollItem.id from Vote v where v.id = :id")
    Optional<Long> findPollItemIdById(@Param("id") Long id);
}
