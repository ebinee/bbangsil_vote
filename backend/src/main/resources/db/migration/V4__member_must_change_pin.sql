-- 초기 PIN(학번 뒤 4자리)으로 로그인한 회원은 PIN을 바꾸기 전까지 다른 기능을 못 쓰게 한다.
-- 기존 회원은 FALSE로 시작하지만, 초기 PIN으로 다시 로그인하는 순간 AuthService가 TRUE로 바꾼다.
ALTER TABLE member ADD COLUMN must_change_pin BOOLEAN NOT NULL DEFAULT FALSE;
