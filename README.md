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
  - **방:** 방 코드로 참가, 빈자리는 봇으로 채우기, 방장이 나가면 안내
  - **단서와 소문:** 개인별 단서 제공, 진실/거짓 선택, 호재·악재 색 표시
  - **거짓말 공개:** 결과에서 거짓말한 사람 표시
  - **거래:** 매수와 매도, 보유 주식과 자산 확인
  - **주가:** 사건과 거래 쏠림을 반영하고, 변한 이유를 한 줄로 표시
  - **최종 순위:** 과열을 걷어낸 기준가로 총자산 계산
- **예상 사용자:** 친구들과 온라인에서 가볍게 즐길 게임을 찾는 누구나 (PC 웹)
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
| F01 방 만들기 | 닉네임(1~10자)을 입력하고 비밀방을 만들거나 빠른 참가로 공개방에 들어간다. 빈자리가 없으면 공개방을 만든다. 기본 라운드는 2분이다 | 필수 |
| F02 방 참가 | 6자리 코드로 참가한다. 코드가 틀렸거나, 방이 가득 찼거나, 이미 시작했으면 이유를 안내하고 막는다 | 필수 |
| F03 게임 시작 | 방장만 시작할 수 있고, 4명 중 빈자리는 봇이 채운다 | 필수 |
| F04 단계 진행 | 남은 시간과 완료 인원을 보여주고, 모두 완료하거나 시간이 끝나면 다음 단계로 넘어간다. 완료한 뒤에는 선택을 바꿀 수 없다. 기본 시간은 정보 공유 20초, 소문 확인 40초, 거래 40초, 결과 20초다 | 필수 |
| F05 내 정보 받기 | 매 라운드 사건 4개를 한 명당 하나씩 나만 볼 수 있는 진짜 단서로 받는다. 호재는 빨간색, 악재는 파란색으로 표시한다 | 필수 |
| F06 소문 공유 | 진실과 거짓 중 하나를 골라 한 번만 퍼뜨린다. 시간 안에 공유하지 않으면 진실이 자동으로 올라간다 | 필수 |
| F07 소문 확인 | 작성자 이름과 소문 4개를 한꺼번에 공개하고, 회사별로 골라 내 정보와 비교한다. 진위는 알려주지 않는다 | 필수 |
| F08 주식 거래 | 고정된 가격으로 여러 번 사고판다. 수량은 직접 입력하거나 25·50·75·100%로 고르고, 잘못된 수량이나 현금 또는 보유 수량을 넘는 주문은 막는다 | 필수 |
| F09 내 자산 확인 | 현금, 보유 수량, 평단가, 손익을 본다. 보유 주식은 다음 라운드로 이어진다 | 필수 |
| F10 라운드 결과 | 참가자별 진실·거짓 공유 여부, 실제 사건, 4명의 손익, 회사별 주가를 확인한다 | 필수 |
| F11 주가 변동 이유 | 회사별 주가가 변한 이유를 한 줄로 본다 (예: 사건 +2,000원 · 과열 +1,000원) | 필수 |
| F12 최종 순위 | 현금과 마지막 기준가로 계산한 주식 평가액을 합쳐 순위를 정하고, 확인 후 로비로 돌아간다. 총자산이 같으면 같은 순위로 표시한다 | 필수 |
| F13 연결 끊김 처리 | 방장을 포함해 누가 나가도 게임을 이어가고 다른 참가자에게 안내한다. 나간 사람은 진실이 자동 공유되고 거래는 하지 않는다 | 필수 |
| F14 혼자 연습하기 | 봇 3명과 연습한다 | 선택 |
| F15 게임 가이드 | 그림으로 규칙과 용어를 본다 | 선택 |
| F16 이어하기 | 새로고침해도 하던 게임으로 돌아온다 | 선택 |
| F17 지난 발언 기록 | 소문 옆에서 작성자의 지난 진실·거짓 횟수를 본다 (예: 진실 2 · 거짓 1) | 선택 |
| F18 종목별 차트 | 주가의 흐름을 본다 | 선택 |

---

## Mad Street · 초기 기획 검토안 v0.1

[01 기획안](docs/product.md) · [02 기능 명세서](docs/features.md) · [03 DB 스키마](docs/db-schema.md) · [04 API 명세서](docs/api.md) · [05 IA 및 화면 설계](docs/ia.md)

[테스트 버전](https://mad-street-26w-c1.web.app/)에서 확인한 게임 규칙을 토대로 작성한 본 개발 계획이다. 아래 문서는 구현 목표를 설명한다. 담당자, 일정, 출시 우선순위와 기술 결정은 팀 합의 전 제안이다.

### 팀원 역할 제안

| 이름 | 학교 | GitHub | 역할 제안 |
|---|---|---|---|
| 팀원 1 |  |  | 프런트엔드·UX, 화면 검증 |
| 팀원 2 |  |  | 백엔드·게임 엔진, 배포 |
| 공동 |  |  | 규칙 합의, 시나리오 검토, 통합 테스트 |

### SDD · 기획안

**Mad Street**는 4명이 각자 다른 기업 정보를 받고 진실과 거짓을 섞어 거래하는 웹 주식 심리 게임이다. 친구나 캠프 참가자가 브라우저에서 짧게 한 판을 즐길 수 있도록 닉네임과 방 코드로 입장한다. 6라운드 후 현금과 보유 주식의 최종 평가액을 합산해 승자를 결정한다.

[기획안 전문](docs/product.md)에서 타깃 사용자, 서비스 목적, 핵심 경험, 역할 분담과 플레이테스트 가설을 확인할 수 있다.

### 기능 명세서

| 기능 ID | 기능 | 우선순위 |
|---|---|---|
| F01~F06 | 방 생성·참가·시작, 단계 전이, 정보 격리, 나가기 | 필수 |
| F07~F09 | 사건 배정, 진실·거짓 선택, 작성자와 소문 공개 | 필수 |
| F10~F11 | 차트 조회, 매수·매도, 자산 반영 | 필수 |
| F12~F15 | 사건 검증, 수급 보정, 자산 이월, 최종 순위 | 필수 |
| F16~F20 | 연습, 그림 가이드, 발언 통계, 복기, 세션 복구 | 선택 |

[기능 명세서](docs/features.md)에서 기능별 동작과 완료 기준을 확인한다.

### 개발 계획

| 날짜 | 목표 | 작업 |
|---|---|---|
| Day 1 | 화면·서버 계약과 판정 기준 합의 | T01 |
| Day 2 | 방과 좌석, 시나리오 생성 | T02~T03 |
| Day 3 | 단계 전이와 정보 공개 | T04~T05 |
| Day 4 | 거래·잔고·차트 연동 | T06 |
| Day 5 | 종목 정산과 6라운드 완주 | T07~T08 |
| Day 6 | 4인 통합 검증, 여유 시 선택 기능 | T09~T10 |
| Day 7 | 배포·회귀 테스트·인계 | T11 |

[프론트엔드 개발 계획](docs/frontend-plan.md)에서 구현 순서와 완료 기준을 확인한다.

## IA 및 화면 설계서

### Mad Street 검토안

```mermaid
flowchart LR
    H[홈] --> W[대기실]
    W --> A[정보 확인]
    A --> B[정보 공유]
    B --> C[구매]
    C --> D[결과]
    D -->|1~5R| A
    D -->|6R| E[최종 순위]
    E --> H
```

| 화면 ID | 화면 | 주요 UI와 행동 |
|---|---|---|
| H01·H02 | 홈 | 닉네임 입력, 방 생성 또는 코드 참가 |
| W01 | 대기실 | 명단 확인, 코드 공유, 방장 시작 |
| R01·R02 | 정보 확인·공유 | 내 단서 확인, 진실 또는 거짓 선택 |
| R03·M01·M02 | 구매 | 소문·차트 확인, 종목과 수량 선택, 체결 |
| R04·M03 | 결과 | 실제 사건, 발언 검증, 종목별 손익과 수급 확인 |
| E01·E02 | 종료 | 순위 확인, 경기 복기, 로비 복귀 |
| X01~X04 | 공통 | 나가기, 관계도, 가이드, 세션 복구 |

[IA 및 화면 설계서](docs/ia.md)에서 화면별 이동 조건과 피그마 시안을 확인한다.

---

## DB 스키마

<!-- ERD 이미지 또는 테이블 정의 -->

### 테이블 목록

| 테이블명 | 설명 |
|---|---|
| rooms | 방 코드, 공개 여부, 라운드 시간, 방 상태 |
| players | 방에 들어온 참가자. 본인 확인용 토큰, 닉네임, 방장·봇 여부, 접속 상태 |
| games | 방에서 진행한 게임과 상태 |
| game_players | 게임별 참가자의 현금, 실현 손익, 완료 여부, 최종 자산과 순위 |
| rounds | 게임의 라운드 번호, 현재 단계, 단계 종료 시각 |
| companies | 회사 이름과 시작 가격 |
| round_prices | 라운드별 회사의 기준가와 거래가 |
| holdings | 참가자가 보유한 회사별 주식 수량과 평단가 |
| trades | 매수·매도 기록 |
| events | 라운드별 사건의 진실 문장과 거짓 문장 |
| event_effects | 사건이 회사 주가에 주는 등락률 |
| rumors | 참가자에게 배정된 사건과 진실·거짓 선택 |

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
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);

CREATE TABLE game_players (
  id INT PRIMARY KEY AUTO_INCREMENT,
  game_id INT NOT NULL,
  player_id INT NOT NULL,
  cash INT NOT NULL,
  realized_profit INT NOT NULL,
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
  phase VARCHAR(20) NOT NULL,
  phase_ends_at DATETIME NOT NULL,
  UNIQUE (game_id, round_no),
  FOREIGN KEY (game_id) REFERENCES games(id)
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
  side VARCHAR(4) NOT NULL,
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
  is_true BOOLEAN NULL,
  UNIQUE (round_id, game_player_id),
  UNIQUE (round_id, event_id),
  FOREIGN KEY (round_id) REFERENCES rounds(id),
  FOREIGN KEY (event_id) REFERENCES events(id),
  FOREIGN KEY (game_player_id) REFERENCES game_players(id)
);
```

---

## API 문서

| Method | Endpoint | 설명 | 요청 | 응답 | 인증 |
|---|---|---|---|---|---|
| GET |  |  |  |  |  |
| POST |  |  |  |  |  |
| PUT |  |  |  |  |  |
| DELETE |  |  |  |  |  |

---

## 배포 결과물

- **서비스 URL:**
- **시연 영상:** (선택)

### 실행 방법

빠른 참가 도입 전에 만든 로컬 MySQL을 사용한다면 DB가 준비된 뒤 아래 명령을 한 번 실행합니다. 기존 방은 비밀방으로 유지됩니다. 새 DB는 초기화할 때 자동으로 설정됩니다.

```bash
docker compose up -d --wait db
docker compose exec -T db mysql -upoker -ppoker stock_poker < backend/db/quick-match.sql
```

기존 로컬 DB에서 단어 채팅을 처음 사용할 때는 다음 명령으로 채팅 테이블을 추가합니다. 새 DB에는 자동으로 생성됩니다.

```bash
docker compose exec -T db mysql -upoker -ppoker stock_poker < backend/db/chat.sql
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
| `npm test` | 백엔드 단위 테스트 |

### 기술 스택

| 분류 | 사용 기술 |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js 24, TypeScript, Docker Compose |
| Database |  |
| Deployment |  |
| 기타 |  |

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
