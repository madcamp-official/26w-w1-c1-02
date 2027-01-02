-- MySQL 컨테이너가 처음 만들어질 때 한 번만 실행된다.
-- 기존 DB에 빠른 참가를 추가할 때는 quick-match.sql만 한 번 실행한다.

-- 한글이 깨지지 않도록 이 파일을 UTF-8로 읽게 한다.
SET NAMES utf8mb4;

CREATE TABLE rooms (
  id INT PRIMARY KEY AUTO_INCREMENT,
  code CHAR(6) NOT NULL UNIQUE,
  round_seconds INT NOT NULL, -- 120 또는 30
  status VARCHAR(20) NOT NULL, -- LOBBY, PLAYING, FINISHED
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  INDEX matchmaking (is_public, status, id)
);

CREATE TABLE quick_match_lock (id INT PRIMARY KEY);
INSERT INTO quick_match_lock (id) VALUES (1);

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
  personality VARCHAR(10) NULL, -- 봇의 성격. 사람은 NULL이고, API로는 보내지 않는다
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);

-- 여기부터 게임용 표. 다른 표를 참조하는 표는 그 표보다 뒤에 둔다.
CREATE TABLE companies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL UNIQUE,
  start_price INT NOT NULL
);

-- 번호 순서는 src/story.ts의 COMPANIES와 같아야 한다.
INSERT INTO companies (id, name, start_price) VALUES
  (1, '한빛드론', 54000),
  (2, '태산드론', 32000),
  (3, '온누리제약', 76000),
  (4, '하늘배송', 21800);

CREATE TABLE games (
  id INT PRIMARY KEY AUTO_INCREMENT,
  room_id INT NOT NULL,
  status VARCHAR(20) NOT NULL, -- PLAYING, FINISHED
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);

CREATE TABLE game_players (
  id INT PRIMARY KEY AUTO_INCREMENT,
  game_id INT NOT NULL,
  player_id INT NOT NULL,
  cash INT NOT NULL,
  is_ready BOOLEAN NOT NULL,
  final_asset INT NULL,
  final_rank INT NULL,
  UNIQUE (game_id, player_id),
  FOREIGN KEY (game_id) REFERENCES games(id),
  FOREIGN KEY (player_id) REFERENCES players(id)
);

-- 이야기는 판마다 새로 뽑으므로 round_infos와 events는 game_id를 가진다.
CREATE TABLE round_infos (
  game_id INT NOT NULL,
  round_no INT NOT NULL,
  title VARCHAR(50) NOT NULL,
  explanation VARCHAR(200) NOT NULL,
  PRIMARY KEY (game_id, round_no),
  FOREIGN KEY (game_id) REFERENCES games(id)
);

CREATE TABLE rounds (
  id INT PRIMARY KEY AUTO_INCREMENT,
  game_id INT NOT NULL,
  round_no INT NOT NULL,
  phase VARCHAR(20) NOT NULL, -- SHARE, CHECK, TRADE, RESULT
  phase_ends_at DATETIME NOT NULL,
  UNIQUE (game_id, round_no),
  FOREIGN KEY (game_id, round_no) REFERENCES round_infos(game_id, round_no)
);

CREATE TABLE round_prices (
  id INT PRIMARY KEY AUTO_INCREMENT,
  round_id INT NOT NULL,
  company_id INT NOT NULL,
  base_price INT NOT NULL, -- 사건만 반영한 가격
  trade_price INT NOT NULL, -- 과열·저평가까지 반영한 가격
  correction_rate DOUBLE NOT NULL, -- 과열(+)·저평가(-) 비율(%)
  streak INT NOT NULL, -- 같은 쪽으로 몰린 연속 횟수
  UNIQUE (round_id, company_id),
  FOREIGN KEY (round_id) REFERENCES rounds(id),
  FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE holdings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  game_player_id INT NOT NULL,
  company_id INT NOT NULL,
  quantity INT NOT NULL,
  avg_price INT NOT NULL,
  UNIQUE (game_player_id, company_id),
  FOREIGN KEY (game_player_id) REFERENCES game_players(id),
  FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE trades (
  id INT PRIMARY KEY AUTO_INCREMENT,
  round_id INT NOT NULL,
  game_player_id INT NOT NULL,
  company_id INT NOT NULL,
  side VARCHAR(4) NOT NULL, -- BUY, SELL
  quantity INT NOT NULL,
  price INT NOT NULL,
  FOREIGN KEY (round_id) REFERENCES rounds(id),
  FOREIGN KEY (game_player_id) REFERENCES game_players(id),
  FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE events (
  id INT PRIMARY KEY AUTO_INCREMENT,
  game_id INT NOT NULL,
  round_no INT NOT NULL,
  true_title VARCHAR(30) NOT NULL,
  true_subtitle VARCHAR(50) NOT NULL,
  true_text VARCHAR(300) NOT NULL,
  true_summary VARCHAR(100) NOT NULL,
  false_title VARCHAR(30) NOT NULL,
  false_subtitle VARCHAR(50) NOT NULL,
  false_text VARCHAR(300) NOT NULL,
  false_summary VARCHAR(100) NOT NULL,
  FOREIGN KEY (game_id, round_no) REFERENCES round_infos(game_id, round_no)
);

CREATE TABLE event_effects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  event_id INT NOT NULL,
  company_id INT NOT NULL,
  change_rate INT NOT NULL, -- 등락률(%)
  UNIQUE (event_id, company_id),
  FOREIGN KEY (event_id) REFERENCES events(id),
  FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE rumors (
  id INT PRIMARY KEY AUTO_INCREMENT,
  round_id INT NOT NULL,
  event_id INT NOT NULL,
  game_player_id INT NOT NULL,
  is_true BOOLEAN NULL, -- 공유 전에는 NULL
  UNIQUE (round_id, game_player_id),
  UNIQUE (round_id, event_id),
  FOREIGN KEY (round_id) REFERENCES rounds(id),
  FOREIGN KEY (event_id) REFERENCES events(id),
  FOREIGN KEY (game_player_id) REFERENCES game_players(id)
);

CREATE TABLE IF NOT EXISTS round_chat (
  id INT PRIMARY KEY AUTO_INCREMENT,
  round_id INT NOT NULL,
  game_player_id INT NOT NULL,
  message VARCHAR(255) NOT NULL,
  sent_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX chat_order (round_id, id),
  FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
  FOREIGN KEY (game_player_id) REFERENCES game_players(id) ON DELETE CASCADE
);
