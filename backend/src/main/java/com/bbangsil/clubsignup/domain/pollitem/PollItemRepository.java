package com.bbangsil.clubsignup.domain.pollitem;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PollItemRepository extends JpaRepository<PollItem, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from PollItem i where i.id = :id")
    Optional<PollItem> findByIdForUpdate(@Param("id") Long id);

    // 투표 목록 응답을 만들 때 투표마다 따로 조회하지 않고 한 번에 가져온다(N+1 방지).
    List<PollItem> findByPoll_IdInOrderByDisplayOrderAsc(Collection<Long> pollIds);
}
