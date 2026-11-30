package com.bbangsil.clubsignup.domain.audit;

import com.bbangsil.clubsignup.domain.member.Member;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "audit_log")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_id")
    private Member actor;

    @Column(nullable = false, length = 50)
    private String action;

    @Column(nullable = false, length = 100)
    private String target;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    private AuditLog(Member actor, String action, String target) {
        this.actor = actor;
        this.action = action;
        this.target = target;
    }

    public static AuditLog of(Member actor, String action, String target) {
        return new AuditLog(actor, action, target);
    }
}
