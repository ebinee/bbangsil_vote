package com.bbangsil.clubsignup.domain.vote;

import com.bbangsil.clubsignup.domain.member.Member;
import com.bbangsil.clubsignup.domain.pollitem.PollItem;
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
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "vote")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Vote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "poll_item_id", nullable = false)
    private PollItem pollItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VoteStatus status;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    private Vote(PollItem pollItem, Member member, VoteStatus status) {
        this.pollItem = pollItem;
        this.member = member;
        this.status = status;
    }

    public static Vote confirmed(PollItem pollItem, Member member) {
        return new Vote(pollItem, member, VoteStatus.CONFIRMED);
    }

    public static Vote waitlisted(PollItem pollItem, Member member) {
        return new Vote(pollItem, member, VoteStatus.WAITLISTED);
    }

    public void cancel() {
        this.status = VoteStatus.CANCELLED;
    }

    public void promoteToConfirmed() {
        this.status = VoteStatus.CONFIRMED;
    }
}
