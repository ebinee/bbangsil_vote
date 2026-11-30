package com.bbangsil.clubsignup.domain.audit;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    List<AuditLog> findTop200ByOrderByIdDesc();

    /** 회원 삭제 시 감사로그는 남기고(target에 학번이 있음) 작성자 연결만 끊는다. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update AuditLog a set a.actor = null where a.actor.id in :memberIds")
    int detachActor(@Param("memberIds") List<Long> memberIds);
}
