-- 선착순 복수투표 방식으로는 정원 개념이 필요 없어 정원 모드/대기열을 제거한다.
ALTER TABLE poll
    DROP COLUMN capacity_mode,
    DROP COLUMN capacity_value;

ALTER TABLE poll_item
    DROP COLUMN capacity;

DROP INDEX idx_vote_item_status ON vote;

ALTER TABLE vote
    DROP COLUMN status;

CREATE INDEX idx_vote_item ON vote (poll_item_id, id);
