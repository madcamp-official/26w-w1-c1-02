# 26w-w1-c1-02

## 공통과제 I : 웹 기반 프로젝트 (2인 1팀)

**목적:** 공통 과제를 함께 수행하며 웹 개발의 전체 흐름을 빠르게 익히고 협업에 적응하기

**결과물:** 기획부터 배포까지 완료된 웹 서비스와 관련 문서 일체

---

## 팀원

| 이름 | 학교 | GitHub | 역할 |
|---|---|---|---|
| 박서연 | 이화여자대학교 | https://github.com/seoyeon0516 |  |
| 이유노 | KAIST |  |  |

---

## 기획안

- **주제:** Stock Poker: 소문으로 속고 속이는 4인 모의투자 심리 게임. 각자 1,000만 원으로 시작해 6라운드 동안 4개 기업에 투자하고, 마지막에 총자산이 가장 많은 사람이 이긴다.
- **목적:** 혼자 사고파는 방식이 많은 기존 모의투자에 "저 사람 말을 믿어도 될까?"라는 심리전을 더해, 주식을 잘 몰라도 친구들과 바로 즐길 수 있는 게임을 만든다.
- **핵심 기능:**
  - **방:** 빠른 참가와 방 코드 참가, 빈자리는 봇으로 채우기, 방장이 나가면 다음 사람이 방장
  - **단서와 소문:** 한 사람에게 사건 하나씩 진실·거짓 카드 제공, 하나를 골라 공유
  - **거짓말 공개:** 결과에서 거짓말한 사람 표시
  - **거래:** 매수와 매도, 보유 주식과 자산 확인
  - **주가:** 사건과 거래 쏠림을 반영하고, 사건별 영향과 과열🔥·저평가🧊 표시
  - **최종 순위:** 과열을 걷어낸 기준가로 총자산 계산
- **예상 사용자:** 친구들과 온라인에서 가볍게 즐길 게임을 찾는 누구나 (PC·모바일 웹)
- **팀원별 역할:**
  - 이유노: 프론트엔드 - 게임 화면, 소문·주문 입력, 차트와 결과
  - 박서연: 백엔드 - 방과 라운드 진행, 거래와 정산, DB, 배포
  - 공동: 기획·검증 - 규칙과 시나리오, 문서 작성, 플레이 테스트


### 개발 일정

| 날짜 | 목표 |
|---|---|
| Day 1 | 주제 확정, 테스트 버전 제작으로 게임 흐름 구체화, 기술 스택 결정, 개발 서버 세팅 |
| Day 2 | 기획 문서 작성, UX/UI 제작, API 설계 |
| Day 3 | DB 설계, 방·라운드 진행 API 개발, 메인·대기방 화면 개발 |
| Day 4 | 소문·거래 API 개발, 게임 진행 화면 개발 |
| Day 5 | 주가 계산·정산 로직 개발, 결과·최종 순위 화면 개발, 프론트·백엔드 연동 |
| Day 6 | 4인 플레이 테스트, 오류 수정, 규칙 밸런스 조정 |
| Day 7 | 배포, 최종 점검, 회고 |

---

## 기능 명세서

| 기능 | 설명 | 우선순위 |
|---|---|---|
| F01 방 만들기 | 닉네임(1~10자)을 입력하고 비밀방을 만들거나 빠른 참가로 공개방에 들어간다. 빈자리가 있는 공개방이 없으면 새로 만든다. 한 라운드는 2분이다 | 필수 |
| F02 방 참가 | 6자리 코드로 참가한다. 코드가 틀렸거나, 방이 가득 찼거나, 게임 중이면 이유를 안내하고 막는다 | 필수 |
| F03 게임 시작 | 대기실에서 방 코드를 복사해 친구를 부른다. 방장만 시작할 수 있고, 4명 중 빈자리는 봇이 채운다 | 필수 |
| F04 단계 진행 | 남은 시간과 완료 인원을 보여주고, 모두 완료하거나 시간이 끝나면 다음 단계로 넘어간다. 정보 공유 20초, 소문 확인 40초, 거래 40초, 결과 20초다 | 필수 |
| F05 내 정보 받기 | 매 라운드 사건 4개를 한 명당 하나씩, 나만 볼 수 있는 진실·거짓 카드로 받는다 | 필수 |
| F06 소문 공유 | 진실과 거짓 중 하나를 골라 한 번만 퍼뜨린다. 시간 안에 공유하지 않으면 진실이 자동으로 올라간다 | 필수 |
| F07 소문 확인 | 작성자 이름과 소문 4개를 한꺼번에 본다. 진위는 알려주지 않는다 | 필수 |
| F08 주식 거래 | 고정된 가격으로 여러 번 사고판다. 수량은 직접 입력하거나 25·50·75·100%로 고르고, 잘못된 수량이나 현금 또는 보유 수량을 넘는 주문은 막는다 | 필수 |
| F09 내 자산 확인 | 총자산, 주문 가능 금액, 보유 수량, 평균 가격, 평가손익을 본다. 보유 주식은 다음 라운드로 이어진다 | 필수 |
| F10 라운드 결과 | 참가자별 진실·거짓 공유 여부, 실제 사건, 4명의 손익, 회사별 주가를 확인한다 | 필수 |
| F11 주가 변동 이유 | 사건마다 회사 주가에 준 영향을 본다 (예: 온누리제약 +18%). 과열된 회사에는 🔥, 저평가된 회사에는 🧊를 붙인다 | 필수 |
| F12 최종 순위 | 현금과 마지막 기준가로 계산한 주식 평가액을 합쳐 순위를 정한다. 총자산이 같으면 같은 순위로 표시한다. 대기실로 돌아가 한 판 더 할 수 있다 | 필수 |
| F13 연결 끊김 처리 | 게임 중 연결이 끊겨도 게임을 이어가고 다른 참가자에게 안내한다. 끊긴 동안 진실이 자동 공유되고 거래는 하지 않는다 | 필수 |
| F14 혼자 연습하기 | 비밀방을 만들고 혼자 시작하면 봇 3명과 연습할 수 있다 | 선택 |
| F15 게임 가이드 | 그림 5장으로 규칙을 본다 | 선택 |
| F16 이어하기 | 새로고침해도 하던 게임으로 돌아온다 | 선택 |
| F18 종목별 차트 | 거래 화면과 최종 순위에서 회사별 주가의 흐름을 본다 | 필수 |
| F19 나가기 | 방에서 나가 홈으로 돌아간다. 게임 중에 나가도 나머지 사람의 게임은 계속된다. 방장이 나가면 먼저 들어온 사람이 방장이 된다 | 필수 |
| F20 이번 판 돌아보기 | 게임이 끝난 뒤 라운드별로 누가 거짓말했는지, 실제 사건과 주가 영향을 다시 본다 | 필수 |

F17 지난 발언 기록은 만들지 않았다.

자세한 내용: [기획안](docs/product.md) · [기능 명세서](docs/features.md) · [프론트엔드 개발 계획](docs/frontend-plan.md)

---

## IA 및 화면 설계서

```mermaid
flowchart LR
    H[홈] --> W[대기실]
    W --> A[정보 공유]
    A --> B[소문 확인]
    B --> C[거래]
    C --> D[결과]
    D -->|1~5R| A
    D -->|6R| E[최종 순위]
    E <--> F[이번 판 돌아보기]
    E -->|한 판 더| W
```

| 화면 | 주요 UI와 행동 |
|---|---|
| 홈 | 닉네임 입력, 빠른 참가, 비밀방 만들기, 코드로 참가, 게임 가이드 |
| 대기실 | 참가자 확인, 방 코드 복사, 방장의 게임 시작 |
| 정보 공유 | 내 사건의 진실·거짓 카드 비교, 하나를 골라 공유 |
| 소문 확인 | 단톡방에서 네 사람의 소문 비교 |
| 거래 | 종목·차트·소문 요약 확인, 수량 선택, 매수·매도, 거래 종료 |
| 결과 | 손익 발표, 실제 사건과 거짓말한 사람, 참가자별 손익과 시세 확인 |
| 최종 순위 | 순위와 종목별 차트 확인, 대기실로 돌아가기 |
| 이번 판 돌아보기 | 라운드별 실제 사건과 공유한 소문 비교 |

화면별 이동 조건과 피그마 시안: [IA 및 화면 설계서](docs/ia.md)

---

## DB 스키마

### ERD

[![Stock Poker ERD](docs/erd.png)](docs/erd.png)

선 끝의 1과 N은 서로 몇 개씩 연결되는지를 뜻한다. 다른 테이블과 연결되지 않는 `quick_match_lock`은 그림에서 뺐다.

### 테이블 목록

| 테이블명 | 설명 |
|---|---|
| rooms | 방 코드, 공개 여부, 라운드 시간, 방 상태 |
| players | 방에 들어온 참가자. 본인 확인용 토큰, 닉네임, 방장·봇 여부, 접속 상태, 봇의 성격 |
| games | 방에서 진행한 게임과 상태 |
| game_players | 게임별 참가자의 현금, 완료 여부, 최종 자산과 순위 |
| rounds | 게임의 라운드 번호, 현재 단계, 단계 종료 시각 |
| companies | 회사 이름과 시작 가격 |
| round_prices | 라운드별 회사의 기준가와 거래가, 과열·저평가 비율과 연속 횟수 |
| holdings | 참가자가 보유한 회사별 주식 수량과 평단가 |
| trades | 매수·매도 기록 |
| round_infos | 게임별 라운드 제목과 돌아보기 설명 |
| events | 게임의 라운드별 사건의 진실 문장과 거짓 문장 |
| event_effects | 사건이 회사 주가에 주는 등락률 |
| rumors | 참가자에게 배정된 사건과 진실·거짓 선택 |
| quick_match_lock | 빠른 참가가 동시에 들어와도 차례로 처리하기 위한 잠금용 한 줄 |

### 주요 테이블 스키마

```sql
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

CREATE TABLE rounds (
  id INT PRIMARY KEY AUTO_INCREMENT,
  game_id INT NOT NULL,
  round_no INT NOT NULL,
  phase VARCHAR(20) NOT NULL, -- SHARE, CHECK, TRADE, RESULT
  phase_ends_at DATETIME NOT NULL,
  UNIQUE (game_id, round_no),
  FOREIGN KEY (game_id, round_no) REFERENCES round_infos(game_id, round_no)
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

전체 스키마: [schema.sql](backend/db/schema.sql)

---

## API 문서

인증이 O인 요청은 `Authorization: Bearer {token}` 헤더가 필요합니다. 에러는 `{ "message": "이유" }`로 응답합니다.

| Method | Endpoint | 설명 | 요청 | 응답 | 인증 |
|---|---|---|---|---|---|
| POST | `/api/rooms` | 비밀방 만들기 | `nickname`, `roundSeconds` | `code`, `playerId`, `token` | X |
| POST | `/api/rooms/quick` | 빠른 참가 | `nickname` | `code`, `playerId`, `token` | X |
| POST | `/api/rooms/:code/players` | 코드로 참가 | `nickname` | `playerId`, `token` | X |
| POST | `/api/rooms/:code/start` | 게임 시작 (방장) | - | `status` | O |
| GET | `/api/rooms/:code/state` | 상태 조회 (1초마다) | - | 방, 단계, 내 자산, 회사, 소문, 결과, 순위 | O |
| POST | `/api/rooms/:code/rumor` | 소문 공유 | `isTrue` | `isTrue`, `isReady` | O |
| POST | `/api/rooms/:code/trades` | 매수·매도 | `companyId`, `side`, `quantity` | `cash`, `tradeCount`, `holding` | O |
| POST | `/api/rooms/:code/ready` | 단계 완료 | `phase` | `isReady` | O |
| POST | `/api/rooms/:code/leave` | 나가기 | - | `hasLeft` | O |
| GET | `/api/rooms/:code/review` | 이번 판 돌아보기 | - | 라운드별 사건, 소문, 주가 영향 | O |

요청과 응답 예시: [API 명세서](docs/api.md)

---

## 배포 결과물

- **서비스 URL:** https://stockpoker.madcamp-kaist.org
- **시연 영상:** (선택)

### 실행 방법

빠른 참가 도입 전에 만든 로컬 MySQL을 사용한다면 DB가 준비된 뒤 아래 명령을 한 번 실행합니다. 기존 방은 비밀방으로 유지됩니다. 새 DB는 초기화할 때 자동으로 설정됩니다.

```bash
docker compose up -d --wait db
docker compose exec -T db mysql -upoker -ppoker stock_poker < backend/db/quick-match.sql
```

```bash
# 저장소 루트에서 실행 (Node.js 24, Docker Compose 필요)
docker compose up -d --build backend
cd frontend
npm ci
npm run dev:live
```

프론트만 모의 서버로 확인할 때는 `npm run dev`를 사용합니다.

Vite 개발 서버에서 [API 상태](http://localhost:5173/api/health)를 열면 백엔드(3000번 포트)로 요청이 전달됩니다. 정상 응답은 `{"status":"ok"}`입니다.

- 백엔드 소스를 수정하면 서버가 자동으로 재시작됩니다.
- 저장소 루트에서 `docker compose down`으로 백엔드를 종료합니다.
- Docker 없이 실행하려면 별도 터미널에서 `cd backend && npm ci && npm run dev`를 실행합니다.

### 서버에 배포하기

`main`에 합치면 학교 서버가 1분 안에 알아채고 자동으로 다시 배포합니다. 서버의 cron이 1분마다 `main`을 확인하며, 기록은 서버의 `~/auto-deploy.log`에 남습니다. 백엔드가 바뀌면 진행 중인 게임이 잠깐 끊길 수 있습니다.

서버를 새로 만들거나 직접 배포할 때는 아래 순서를 따릅니다.

화면(Caddy), 백엔드, MySQL을 `deploy/compose.prod.yaml`로 함께 실행합니다. 처음 한 번만 `deploy/.env`를 만들고 DB 비밀번호를 정합니다.

```bash
cp deploy/.env.example deploy/.env
```

배포와 재배포 명령은 같습니다. 실행 후 서버 안에서 `http://localhost:8080`으로 확인하고, Cloudflare 터널은 8080번 포트에 연결합니다.

```bash
docker compose -f deploy/compose.prod.yaml up -d --build --wait
```

`schema.sql`은 DB를 처음 만들 때만 실행되므로, 이후 DB 구조를 바꾸면 변경 SQL을 직접 적용해야 합니다. DB 비밀번호도 처음 만들 때 정해지므로 나중에 `deploy/.env`만 바꾸면 접속되지 않습니다.

### 개발 도구

Node.js 24를 사용합니다. 저장소 루트에서 VS Code를 열고 추천 확장인 Prettier와 ESLint를 설치하면 저장 시 포맷과 자동 수정이 적용됩니다.

각 폴더에서 최초 한 번 `npm ci`로 의존성을 설치합니다. Docker로 백엔드를 실행하더라도 로컬 편집기와 검사를 위해 백엔드 의존성이 필요합니다.

| 명령어 | 동작 |
|---|---|
| `npm run format` | Prettier로 코드 정리 |
| `npm run lint:fix` | ESLint 자동 수정 |
| `npm run check` | 포맷, 린트, 타입 검사 및 백엔드 단위 테스트 |
| `npm run build` | 프론트엔드 배포용 빌드 |
| `npm test` | 단위 테스트 |
| `npm run test:e2e` | 프론트엔드 브라우저 테스트 |

### 기술 스택

| 분류 | 사용 기술 |
|---|---|
| Frontend | React, TypeScript, Vite, React Router, TanStack Query |
| Backend | Node.js 24, TypeScript, Express |
| Database | MySQL 8.4 |
| Deployment | Docker Compose, Caddy, Cloudflare Tunnel, KCLOUD VM |
| 테스트 | Node.js 내장 테스트, Vitest, Playwright |

---

## 회고 문서

> [KPT 방법론 참고](https://velog.io/@habwa/%EB%8B%A8%EA%B8%B0-%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%ED%9A%8C%EA%B3%A0-KPT-%EB%B0%A9%EB%B2%95%EB%A1%A0)

### Keep — 잘 된 점, 다음에도 유지할 것

-
-
-

### Problem — 아쉬웠던 점, 개선이 필요한 것

-
-
-

### Try — 다음번에 시도해볼 것

-
-
-

### 팀원별 소감

**팀원 1:**

> 

**팀원 2:**

> 

---

## 참고 자료

- [SDD(스펙 주도 개발) 이해하기](https://news.hada.io/topic?id=21338)
- [Software Design Document Best Practices](https://www.atlassian.com/work-management/project-management/design-document)
- [IA 정보구조도 작성 방법](https://brunch.co.kr/@nyonyo/7)
- [기획자 화면설계서 작성법](https://brunch.co.kr/@soup/10)
- [Figma 와이어프레임 가이드](https://www.figma.com/ko-kr/resource-library/what-is-wireframing/)
- [무료 Figma 와이어프레임 키트](https://www.figma.com/ko-kr/templates/wireframe-kits/)
- [와이어프레임 실전](https://www.elancer.co.kr/blog/view?seq=164)
- [ERD/DB 설계 총정리](https://inpa.tistory.com/entry/DB-%F0%9F%93%9A-%EB%8D%B0%EC%9D%B4%ED%84%B0-%EB%AA%A8%EB%8D%B8%EB%A7%81-%EA%B0%9C%EB%85%90-ERD-%EB%8B%A4%EC%9D%B4%EC%96%B4%EA%B7%B8%EB%9E%A8)
- [API 명세서 작성 가이드라인](https://velog.io/@sebinChu/BackEnd-API-%EB%AA%85%EC%84%B8%EC%84%9C-%EC%9E%91%EC%84%B1-%EA%B0%80%EC%9D%B4%EB%93%9C-%EB%9D%BC%EC%9D%B8)
- [좋은 README 작성하는 방법](https://velog.io/@sabo/good-readme)
- [단기 프로젝트 회고 KPT 방법론](https://velog.io/@habwa/%EB%8B%A8%EA%B8%B0-%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%ED%9A%8C%EA%B3%A0-KPT-%EB%B0%A9%EB%B2%95%EB%A1%A0)
