# Stock Poker 프론트엔드

Node 24와 npm을 사용합니다. 이 폴더에서 `npm ci` 후 `npm run dev`를 실행하세요.

## 1단계 미리보기

홈에서 대기실 미리보기를 선택하거나 개발 서버의 `/rooms/F7K2W9`로 이동합니다.
화면 아래에서 대기실, 정보 공유, 소문 확인, 거래, 라운드 결과, 최종 순위를 선택합니다.
Shift + D로 선택기를 숨기거나 표시합니다. 모의 시간은 0초에 멈춥니다.
게임 시작은 정보 공유 상태를 표시하며, 나가기는 홈으로 돌아갑니다.
각 단계의 본문과 실제 방 생성 및 참가는 [개발 계획](../docs/frontend-plan.md)에 따라 이후에 연결합니다.

기본 개발 모드에서만 MSW가 방 상태 조회를 처리합니다. 샘플 세션과 상태는 탭별 메모리에 있습니다.
`npm run dev:live`는 MSW 없이 /api 요청을 127.0.0.1의 3000번 포트로 전달합니다.
현재 실제 세션 발급 전이므로 이 모드에서는 홈만 표시됩니다.

## 검증

- `npm run check`로 서식, 린트, 타입을 확인합니다.
- `npm test`로 요청 처리 테스트를 실행합니다.
- `npm run test:e2e`로 Chrome에서 세 가지 창 크기를 검사하고 test-results에 화면을 저장합니다. 설치된 Playwright Chromium을 쓰려면 PW_CHANNEL을 chromium으로 설정합니다.
- `npm run build`로 모의 서버와 선택기를 제외한 배포 파일을 만듭니다.

PC 시안 기준 크기는 1440×900입니다. 원본 서체 Apple SD Gothic Neo가 없는 환경에서는 Noto Sans KR, 맑은 고딕, 시스템 sans-serif 순서로 대체합니다.
