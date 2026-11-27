package com.bbangsil.clubsignup.domain.pollitem;

import jakarta.persistence.LockModeType;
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

    List<PollItem> findByPoll_IdOrderByDisplayOrderAsc(Long pollId);
}
