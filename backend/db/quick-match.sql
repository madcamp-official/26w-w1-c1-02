-- 기존 DB에 한 번만 적용한다. 기존 방은 모두 비밀방이다.
ALTER TABLE rooms
  ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE,
  ADD INDEX matchmaking (is_public, status, id);

-- 빈 공개방 목록에도 동시 요청을 직렬화할 수 있도록 한 행을 잠근다.
CREATE TABLE quick_match_lock (id INT PRIMARY KEY);
INSERT INTO quick_match_lock (id) VALUES (1);
