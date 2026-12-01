-- 이름 옆에 보여줄 이모지. 비어 있으면 애플리케이션이 기본값(🍞)으로 보여준다.
ALTER TABLE member
    ADD COLUMN emoji VARCHAR(16) NULL;
