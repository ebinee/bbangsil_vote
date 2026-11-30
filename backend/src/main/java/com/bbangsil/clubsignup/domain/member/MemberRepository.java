package com.bbangsil.clubsignup.domain.member;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MemberRepository extends JpaRepository<Member, Long> {

    Optional<Member> findByStudentId(String studentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Member m where m.studentId = :studentId")
    Optional<Member> findByStudentIdForUpdate(@Param("studentId") String studentId);

    List<Member> findAllByOrderByIdAsc();

    boolean existsByRole(MemberRole role);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Member m where m.id in :ids")
    int deleteByIds(@Param("ids") List<Long> ids);
}
