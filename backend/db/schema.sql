-- MySQL 컨테이너가 처음 만들어질 때 한 번만 실행된다.
-- 이 파일을 고친 뒤에는 DB를 지우고 다시 만들어야 반영된다.

-- 한글이 깨지지 않도록 이 파일을 UTF-8로 읽게 한다.
SET NAMES utf8mb4;

CREATE TABLE rooms (
  id INT PRIMARY KEY AUTO_INCREMENT,
  code CHAR(6) NOT NULL UNIQUE,
  round_seconds INT NOT NULL, -- 120 또는 30
  status VARCHAR(20) NOT NULL -- LOBBY, PLAYING, FINISHED
);

-- rooms를 참조하므로 rooms보다 뒤에 만들어야 한다.
CREATE TABLE players (
  id INT PRIMARY KEY AUTO_INCREMENT,
  room_id INT NOT NULL,
  token CHAR(36) NOT NULL UNIQUE,
  nickname VARCHAR(10) NOT NULL,
  is_host BOOLEAN NOT NULL,
  is_bot BOOLEAN NOT NULL,
  is_connected BOOLEAN NOT NULL,
  last_seen_at DATETIME NULL, -- 마지막 상태 조회 시각. 봇은 NULL
  has_left BOOLEAN NOT NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);
