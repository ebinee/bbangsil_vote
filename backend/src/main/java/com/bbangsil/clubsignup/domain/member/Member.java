package com.bbangsil.clubsignup.domain.member;

import com.bbangsil.clubsignup.domain.term.Term;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "member")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Member {

    public static final String DEFAULT_EMOJI = "🍞";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(name = "student_id", nullable = false, length = 20)
    private String studentId;

    @Column(name = "pin_hash", nullable = false, length = 100)
    private String pinHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MemberRole role;

    @Column(name = "is_active", nullable = false)
    private boolean active;

    @Column(length = 16)
    private String emoji;

    @Column(name = "failed_pin_attempts", nullable = false)
    private int failedPinAttempts;

    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "term_id")
    private Term term;

    // 초기 PIN(학번 뒤 4자리) 상태. TRUE면 PIN을 바꾸기 전까지 SessionInterceptor가 다른 API를 막는다.
    @Column(name = "must_change_pin", nullable = false)
    private boolean mustChangePin;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public Member(String name, String studentId, String pinHash, MemberRole role, Term term) {
        this.name = name;
        this.studentId = studentId;
        this.pinHash = pinHash;
        this.role = role;
        this.term = term;
        this.active = true;
        this.failedPinAttempts = 0;
    }

    public void assignTerm(Term term) {
        this.term = term;
    }

    public boolean canLogIn(LocalDateTime now) {
        return active && term != null && term.isValidAt(now.toLocalDate());
    }

    public boolean isLocked(LocalDateTime now) {
        return lockedUntil != null && now.isBefore(lockedUntil);
    }

    public void recordFailedPinAttempt(LocalDateTime now, int threshold, Duration lockDuration) {
        this.failedPinAttempts++;
        if (this.failedPinAttempts >= threshold) {
            this.lockedUntil = now.plus(lockDuration);
            this.failedPinAttempts = 0;
        }
    }

    public void resetFailedAttempts() {
        this.failedPinAttempts = 0;
        this.lockedUntil = null;
    }

    public String getDisplayEmoji() {
        return emoji != null ? emoji : DEFAULT_EMOJI;
    }

    public void applyAdminUpdate(String name, Boolean active, Term term, MemberRole role, boolean unlock) {
        if (name != null) {
            changeName(name);
        }
        if (active != null) {
            this.active = active;
        }
        if (term != null) {
            this.term = term;
        }
        if (role != null) {
            this.role = role;
        }
        if (unlock) {
            resetFailedAttempts();
        }
    }

    public void changeName(String name) {
        this.name = name;
    }

    public void changeEmoji(String emoji) {
        this.emoji = emoji;
    }

    /** 관리자가 초기 PIN으로 되돌린다. 다음 로그인 후 PIN 변경이 강제된다. */
    public void resetPin(String newPinHash) {
        this.pinHash = newPinHash;
        this.mustChangePin = true;
        resetFailedAttempts();
    }

    /** 본인이 새 PIN으로 바꾼다. 강제 변경 상태가 풀린다. */
    public void changePin(String newPinHash) {
        this.pinHash = newPinHash;
        this.mustChangePin = false;
        resetFailedAttempts();
    }

    public void requirePinChange() {
        this.mustChangePin = true;
    }
}
