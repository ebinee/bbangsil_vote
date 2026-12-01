package com.bbangsil.clubsignup.domain.authsession;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthSessionRepository extends JpaRepository<AuthSession, Long> {

    Optional<AuthSession> findByTokenHash(String tokenHash);

    // 인증이 필요한 모든 요청마다 실행되므로 회원과 학기(canLogIn 검사용)까지 한 쿼리로 가져와
    // 지연 로딩 왕복을 없앤다. 학기 없는 회원도 있을 수 있어 term은 left join.
    @Query("select s from AuthSession s join fetch s.member m left join fetch m.term where s.tokenHash = :tokenHash")
    Optional<AuthSession> findWithMemberByTokenHash(@Param("tokenHash") String tokenHash);

    void deleteByTokenHash(String tokenHash);

    void deleteByMember_IdAndTokenHashNot(Long memberId, String tokenHash);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AuthSession s where s.member.id in :memberIds")
    int deleteByMemberIds(@Param("memberIds") List<Long> memberIds);
}
