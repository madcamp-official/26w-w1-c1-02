# 26w-w1-c1-02

## 공통과제 I : 웹 기반 프로젝트 (2인 1팀)

**목적:** 공통 과제를 함께 수행하며 웹 개발의 전체 흐름을 빠르게 익히고 협업에 적응하기

**결과물:** 기획부터 배포까지 완료된 웹 서비스와 관련 문서 일체

---

## 팀원

| 이름 | 학교 | GitHub | 역할 |
|---|---|---|---|
| 박서연 | 이화여자대학교 | https://github.com/seoyeon0516 |  |
| 이유노 |  |  |  |

---

## 기획안

- **주제:** Stock Poker: 소문으로 속고 속이는 4인 모의투자 심리 게임. 각자 1,000만 원으로 시작해 6라운드 동안 4개 기업에 투자하고, 마지막에 총자산이 가장 많은 사람이 이긴다.
- **목적:** 혼자 사고파는 방식이 많은 기존 모의투자에 "저 사람 말을 믿어도 될까?"라는 심리전을 더해, 주식을 잘 몰라도 친구들과 바로 즐길 수 있는 게임을 만든다.
- **핵심 기능:**
  - **방:** 방 코드로 참가, 빈자리는 봇으로 채우기, 방장이 나가면 안내
  - **단서와 소문:** 개인별 단서 제공, 진실/거짓 선택, 호재·악재 색 표시
  - **거짓말 공개:** 결과에서 거짓말한 사람 표시, 지난 발언의 진실·거짓 횟수 표시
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
|  |  | 필수 |
|  |  | 필수 |
|  |  | 선택 |
|  |  | 선택 |

---

## IA 및 화면 설계서

### 서비스 구조 (IA)

<!-- Figma 링크 또는 이미지 첨부 -->

### 페이지별 화면 설계

| 페이지 | 주요 UI 요소 | 사용자 행동 | 비고 |
|---|---|---|---|
| 메인 |  |  |  |
|  |  |  |  |
|  |  |  |  |

---

## DB 스키마

<!-- ERD 이미지 또는 테이블 정의 -->

### 테이블 목록

| 테이블명 | 설명 |
|---|---|
|  |  |
|  |  |

### 주요 테이블 스키마

```sql
-- 예시
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  ...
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

```bash
# 저장소 루트에서 실행 (Node.js 24, Docker Compose 필요)
docker compose up -d --build backend
cd frontend
npm ci
npm run dev
```

Vite 개발 서버에서 [API 상태](http://localhost:5173/api/health)를 열면 백엔드(3000번 포트)로 요청이 전달됩니다. 정상 응답은 `{"status":"ok"}`입니다.

- 백엔드 소스를 수정하면 서버가 자동으로 재시작됩니다.
- 저장소 루트에서 `docker compose down`으로 백엔드를 종료합니다.
- Docker 없이 실행하려면 별도 터미널에서 `cd backend && npm ci && npm run dev`를 실행합니다.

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
