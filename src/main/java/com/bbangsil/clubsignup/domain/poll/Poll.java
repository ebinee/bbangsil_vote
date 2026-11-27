package com.bbangsil.clubsignup.domain.poll;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "poll")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Poll {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false)
    private boolean anonymous;

    @Column(name = "multi_select", nullable = false)
    private boolean multiSelect;

    @Enumerated(EnumType.STRING)
    @Column(name = "capacity_mode", nullable = false, length = 20)
    private PollCapacityMode capacityMode;

    @Column(name = "capacity_value")
    private Integer capacityValue;

    @Column(name = "opens_at", nullable = false)
    private LocalDateTime opensAt;

    @Column(name = "closes_at", nullable = false)
    private LocalDateTime closesAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PollStatus status;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public Poll(
            String title,
            boolean anonymous,
            boolean multiSelect,
            PollCapacityMode capacityMode,
            Integer capacityValue,
            LocalDateTime opensAt,
            LocalDateTime closesAt) {
        this.title = title;
        this.anonymous = anonymous;
        this.multiSelect = multiSelect;
        this.capacityMode = capacityMode;
        this.capacityValue = capacityValue;
        this.opensAt = opensAt;
        this.closesAt = closesAt;
        this.status = PollStatus.ACTIVE;
    }

    public boolean isPublishedAt(LocalDateTime now) {
        return status == PollStatus.ACTIVE && !now.isBefore(opensAt);
    }

    public boolean isOpenAt(LocalDateTime now) {
        return status == PollStatus.ACTIVE && !now.isBefore(opensAt) && !now.isAfter(closesAt);
    }

    public void update(String title, LocalDateTime opensAt, LocalDateTime closesAt, PollStatus status) {
        if (title != null) {
            this.title = title;
        }
        if (opensAt != null) {
            this.opensAt = opensAt;
        }
        if (closesAt != null) {
            this.closesAt = closesAt;
        }
        if (status != null) {
            this.status = status;
        }
    }
}
