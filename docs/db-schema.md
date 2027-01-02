# Stock Poker DB 스키마

## 테이블 목록

| **테이블명** | **설명** |
| --- | --- |
| rooms | 방 코드, 공개 여부, 라운드 시간, 방 상태 |
| players | 방에 들어온 참가자. 본인 확인용 토큰, 닉네임, 방장·봇 여부, 접속 상태, 봇의 성격 |
| games | 방에서 진행한 게임과 상태 |
| game_players | 게임별 참가자의 현금, 완료 여부, 최종 자산과 순위 |
| rounds | 게임의 라운드 번호, 현재 단계, 단계 종료 시각 |
| companies | 회사 이름과 시작 가격 |
| round_prices | 라운드별 회사의 기준가와 거래가, 과열·저평가 비율과 연속 횟수 |
| holdings | 참가자가 보유한 회사별 주식 수량과 평단가 |
| trades | 매수·매도 기록 |
| events | 게임의 라운드별 사건의 진실 문장과 거짓 문장 |
| event_effects | 사건이 회사 주가에 주는 등락률 |
| rumors | 참가자에게 배정된 사건과 진실·거짓 선택 |
| round_infos | 게임별 라운드 제목과 돌아보기 설명 |
| quick_match_lock | 빠른 참가가 동시에 들어와도 차례로 처리하기 위한 잠금용 한 줄 |

## 테이블 스키마

원본은 [schema.sql](../backend/db/schema.sql)이다. 처음에 넣는 데이터(회사 4개, 잠금용 한 줄)도 그 파일에 있다.

```sql
CREATE TABLE rooms (
  id INT PRIMARY KEY AUTO_INCREMENT,
  code CHAR(6) NOT NULL UNIQUE,
  round_seconds INT NOT NULL, -- 120 또는 30
  status VARCHAR(20) NOT NULL, -- LOBBY, PLAYING, FINISHED
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  INDEX matchmaking (is_public, status, id)
);

CREATE TABLE quick_match_lock (id INT PRIMARY KEY);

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

CREATE TABLE companies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL UNIQUE,
  start_price INT NOT NULL
);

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
```
