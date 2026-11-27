package com.bbangsil.clubsignup.domain.vote;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VoteRepository extends JpaRepository<Vote, Long> {

    Optional<Vote> findByPollItem_IdAndMember_Id(Long pollItemId, Long memberId);

    long countByPollItem_IdAndStatus(Long pollItemId, VoteStatus status);

    Optional<Vote> findFirstByPollItem_IdAndStatusOrderByIdAsc(Long pollItemId, VoteStatus status);

    long countByPollItem_Poll_IdAndStatus(Long pollId, VoteStatus status);

    Optional<Vote> findFirstByPollItem_Poll_IdAndStatusOrderByIdAsc(Long pollId, VoteStatus status);

    boolean existsByPollItem_Poll_IdAndMember_IdAndStatusNot(Long pollId, Long memberId, VoteStatus status);

    @Query("select v from Vote v join fetch v.member where v.pollItem.id = :pollItemId "
            + "and v.status = :status order by v.id asc")
    List<Vote> findWithMemberByPollItemIdAndStatusOrderByIdAsc(
            @Param("pollItemId") Long pollItemId, @Param("status") VoteStatus status);

    @Query("select v.pollItem.id from Vote v where v.id = :id")
    Optional<Long> findPollItemIdById(@Param("id") Long id);
}
