CREATE TABLE term (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(30) NOT NULL,
    start_date DATE        NOT NULL,
    end_date   DATE        NOT NULL
);

CREATE TABLE member (
    id                   BIGINT AUTO_INCREMENT PRIMARY KEY,
    name                 VARCHAR(50)  NOT NULL,
    student_id           VARCHAR(20)  NOT NULL,
    pin_hash             VARCHAR(100) NOT NULL,
    role                 VARCHAR(20)  NOT NULL DEFAULT 'MEMBER',
    is_active            BOOLEAN      NOT NULL DEFAULT TRUE,
    failed_pin_attempts  INT          NOT NULL DEFAULT 0,
    locked_until         DATETIME(6)  NULL,
    term_id              BIGINT       NULL,
    created_at           DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_member_student_id UNIQUE (student_id),
    CONSTRAINT fk_member_term FOREIGN KEY (term_id) REFERENCES term (id)
);

CREATE INDEX idx_member_term ON member (term_id);

CREATE TABLE auth_session (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id     BIGINT       NOT NULL,
    token_hash    VARCHAR(100) NOT NULL,
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    last_seen_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    expires_at    DATETIME(6)  NOT NULL,
    CONSTRAINT uk_auth_session_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_auth_session_member FOREIGN KEY (member_id) REFERENCES member (id)
);

CREATE INDEX idx_auth_session_member ON auth_session (member_id);

-- 투표 (관리자가 만드는 카카오톡 투표 스타일 투표)
CREATE TABLE poll (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    title          VARCHAR(100) NOT NULL,
    anonymous      BOOLEAN      NOT NULL DEFAULT FALSE,
    multi_select   BOOLEAN      NOT NULL DEFAULT FALSE,
    capacity_mode  VARCHAR(20)  NOT NULL,
    capacity_value INT          NULL,
    opens_at       DATETIME(6)  NOT NULL,
    closes_at      DATETIME(6)  NOT NULL,
    status         VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);

-- 투표 항목 (텍스트 항목 또는 날짜 항목)
CREATE TABLE poll_item (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    poll_id        BIGINT       NOT NULL,
    label          VARCHAR(100) NOT NULL,
    item_date      DATE         NULL,
    capacity       INT          NULL,
    display_order  INT          NOT NULL DEFAULT 0,
    created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_poll_item_poll FOREIGN KEY (poll_id) REFERENCES poll (id)
);

CREATE INDEX idx_poll_item_poll ON poll_item (poll_id);

CREATE TABLE vote (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    poll_item_id  BIGINT      NOT NULL,
    member_id     BIGINT      NOT NULL,
    status        VARCHAR(20) NOT NULL,
    created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_vote_item_member UNIQUE (poll_item_id, member_id),
    CONSTRAINT fk_vote_poll_item FOREIGN KEY (poll_item_id) REFERENCES poll_item (id),
    CONSTRAINT fk_vote_member FOREIGN KEY (member_id) REFERENCES member (id)
);

CREATE INDEX idx_vote_item_status ON vote (poll_item_id, status, id);

CREATE TABLE audit_log (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_id   BIGINT       NULL,
    action     VARCHAR(50)  NOT NULL,
    target     VARCHAR(100) NOT NULL,
    created_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_audit_log_actor FOREIGN KEY (actor_id) REFERENCES member (id)
);
