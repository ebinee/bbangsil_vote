package com.bbangsil.clubsignup.domain.pollitem;

import com.bbangsil.clubsignup.domain.poll.Poll;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "poll_item")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PollItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "poll_id", nullable = false)
    private Poll poll;

    @Column(nullable = false, length = 100)
    private String label;

    @Column(name = "item_date")
    private LocalDate itemDate;

    @Column
    private Integer capacity;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public PollItem(Poll poll, String label, LocalDate itemDate, Integer capacity, int displayOrder) {
        this.poll = poll;
        this.label = label;
        this.itemDate = itemDate;
        this.capacity = capacity;
        this.displayOrder = displayOrder;
    }
}
