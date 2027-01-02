# **Stock Poker API 명세서**

## **1. 공통 규칙**

- 데이터는 JSON으로 주고받는다.
- **방 만들기, 빠른 참가, 코드 참가를 뺀 모든 요청**은 헤더에 토큰을 넣는다.

```json
Authorization: Bearer {token}
```

- `token`은 본인에게만 보내고, 주소나 다른 참가자의 정보에는 넣지 않는다.
- `:code`에는 6자리 방 코드를 넣는다. 예: `/api/rooms/F7K2W9/state`
- 프론트에서 버튼을 막더라도 서버에서 한 번 더 확인한다.
- 진실·거짓 문장은 프론트 코드에 적지 않고 API로만 보낸다.
- 에러는 아래 모양으로 보내고, `message`에는 이유를 구체적으로 적는다.

```json
{ "message": "현금이 부족해요" }
```

**상태 코드**

| **코드** | **뜻** | **프론트 처리** |
| --- | --- | --- |
| 200 | 성공 | - |
| 201 | 새로 만들어짐 | - |
| 400 | 값이 없거나 형식이 틀림 | `message` 보여주기 |
| 401 | `token`이 없거나 틀림 | 상태 조회에서 나오면 홈으로 이동, 그 외에는 `message` 보여주기 |
| 403 | 권한이 없음 (방장이 아님, 그 방의 참가자가 아님, 이미 나간 사람) | 401과 같음 |
| 404 | 방이나 회사를 찾을 수 없음 | 401과 같음 |
| 409 | 지금은 할 수 없음 | `message` 보여주기 |
| 500 | 서버 오류 | "잠시 후 다시 시도해 주세요" |

**공통 에러:** 아래는 API마다 반복되므로 상세 설명에서 생략한다.

| **코드** | **적용되는 API** |
| --- | --- |
| 401 `token`이 틀림, 403 그 방의 참가자가 아님 | 토큰이 필요한 모든 API |
| 404 방을 찾을 수 없음 | 주소에 `:code`가 있는 모든 API |
| 500 서버 오류 | 모든 API |

**값의 종류**

| **이름** | **값** |
| --- | --- |
| status | `LOBBY` 대기실 / `PLAYING` 게임 중 / `FINISHED` 끝남 |
| phase | `SHARE` 정보 공유 / `CHECK` 소문 확인 / `TRADE` 거래 / `RESULT` 결과 |
| side | `BUY` 매수 / `SELL` 매도 |
| mood | `HOT` 과열 🔥 / `COLD` 저평가 🧊 / `null` 없음 |

## **2. API 목록**

| **번호** | **기능** | **Method** | **주소** | **기능 ID** | **토큰** |
| --- | --- | --- | --- | --- | --- |
| 1 | 방 만들기 | POST | `/api/rooms` | F01 | X |
| 1a | 빠른 참가 | POST | `/api/rooms/quick` | F01, F02 | X |
| 2 | 방 참가 | POST | `/api/rooms/:code/players` | F02 | X |
| 3 | 게임 시작 | POST | `/api/rooms/:code/start` | F03, F14 | O |
| 4 | 상태 조회 | GET | `/api/rooms/:code/state` | F04~F13, F16, F18 | O |
| 5 | 소문 공유 | POST | `/api/rooms/:code/rumor` | F06 | O |
| 5a | 단어 채팅 | POST | `/api/rooms/:code/chat` | F07 | O |
| 6 | 매수·매도 | POST | `/api/rooms/:code/trades` | F08 | O |
| 7 | 단계 완료 | POST | `/api/rooms/:code/ready` | F04 | O |
| 8 | 나가기 | POST | `/api/rooms/:code/leave` | F19 | O |
| 9 | 이번 판 돌아보기 | GET | `/api/rooms/:code/review` | F20 | O |

**사용 순서**

1. 비밀방 만들기, 빠른 참가 또는 코드 참가 → 방 코드, `playerId`, `token` 저장
2. 상태 조회를 1초마다 반복
3. 방장이 게임 시작
4. 소문 공유 → 소문 확인 후 단계 완료 → 매수·매도 → 단계 완료 → 결과 확인 후 단계 완료
5. 4번을 6라운드 반복 → 최종 순위 → 이번 판 돌아보기
6. 대기실로 돌아가 한 판 더 하거나 나가기

## **3. API 상세**

### **1) 비밀방 만들기**

항상 비밀방을 만든다. 프론트에서는 기본 120초로 요청하며 기존 30초 요청도 지원한다.

**`POST /api/rooms`**

| **요청** | **타입** | **필수** | **설명** |
| --- | --- | --- | --- |
| nickname | 글자 | O | 1~10자 |
| roundSeconds | 숫자 | O | 120 또는 30 |

```json
{ "nickname": "지민", "roundSeconds": 120 }
```

**응답 (201)**

```json
{ "code": "F7K2W9", "playerId": 1, "token": "550e8400-e29b-41d4-a716-446655440000" }
```

| **에러** | **언제** |
| --- | --- |
| 400 | 닉네임이나 라운드 시간이 잘못됨 |

### **1a) 빠른 참가**

**`POST /api/rooms/quick`**

```json
{ "nickname": "지민" }
```

- 닉네임은 앞뒤 공백을 제거한 후 1~10자여야 한다. 잘못된 입력에는 400을 반환한다.
- 대기 중인 공개방 중 실제 참가자가 1~3명인 가장 오래된 방에 참가한다. 2분 이상 응답이 없는 참가자와 봇은 제외한다.
- 대상이 없으면 120초 공개방을 만들고 요청자가 방장이 된다. 방장이 게임을 시작한다.
- 생성과 참가 모두 201과 함께 방 만들기와 같은 형식으로 `code`, `playerId`, `token`을 반환한다.

### **2) 방 참가**

**`POST /api/rooms/:code/players`**

| **요청** | **타입** | **필수** | **설명** |
| --- | --- | --- | --- |
| nickname | 글자 | O | 1~10자 |

```json
{ "nickname": "여우" }
```

**응답 (201)**

```json
{ "playerId": 2, "token": "7c9e6679-7425-40de-944b-e07fc1f90ae7" }
```

| **에러** | **언제** |
| --- | --- |
| 400 | 닉네임이 없거나 10자를 넘음 |
| 409 | 방이 가득 찼거나 게임 중임 |

게임이 끝난 뒤 빈자리가 있으면 참가할 수 있다.

### **3) 게임 시작**

**`POST /api/rooms/:code/start`**

요청 값은 없다. 빈자리는 서버가 봇으로 채운다.

- **혼자 연습하기:** 방 만들기와 게임 시작을 이어서 부른다.
- **같은 방에서 다시 시작:** 게임이 끝난 방에서 다시 부르면 새 게임이 시작된다. 이전 판의 봇은 빼고 빈자리를 새로 채운다.

**응답 (200)**

```json
{ "status": "PLAYING" }
```

| **에러** | **언제** |
| --- | --- |
| 403 | 방장이 아님 |
| 409 | 이미 게임 중임 |

### **4) 상태 조회**

**`GET /api/rooms/:code/state`**

요청 값은 없다. 프론트가 1초마다 부른다. 모든 상태에서 `isPublic`은 공개방이면 `true`, 비밀방이면 `false`다.

**응답 (200):** 1라운드에 온누리제약 10주를 산 직후의 예시다. 짧게 줄였으며 실제로는 참가자, 회사, 소문이 각각 4개씩 들어간다.

```json
{
  "status": "PLAYING",
  "isPublic": false,
  "roundSeconds": 120,
  "round": 1,
  "roundTitle": "온누리제약, 신약 ‘폴라’ 개발 착수!",
  "phase": "TRADE",
  "remainingSeconds": 32,
  "readyCount": 2,
  "players": [
    {
      "playerId": 1,
      "nickname": "지민",
      "isHost": true,
      "isBot": false,
      "isConnected": true,
      "hasLeft": false
    }
  ],
  "me": {
    "playerId": 1,
    "isReady": false,
    "cash": 9240000,
    "totalAsset": 10000000,
    "rank": 1,
    "tradeCount": 1,
    "holdings": [{ "companyId": 3, "quantity": 10, "avgPrice": 76000 }]
  },
  "myClue": {
    "sharedIsTrue": true,
    "true": {
      "title": "8곳 참여",
      "subtitle": "운송 물량 증가",
      "text": "병원 **8곳**이 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **늘었다.**"
    },
    "false": {
      "title": "2곳 참여",
      "subtitle": "운송 물량 감소",
      "text": "병원 **2곳**만 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **줄었다.**"
    }
  },
  "companies": [
    {
      "companyId": 3,
      "name": "온누리제약",
      "price": 76000,
      "changeAmount": null,
      "changeRate": null,
      "mood": null,
      "history": [{ "round": 0, "price": 76000 }]
    }
  ],
  "rumors": [
    {
      "playerId": 1,
      "text": "병원 **8곳**이 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **늘었다.**",
      "summary": "임상 **8곳 참여**로 하늘배송 운송 물량 증가"
    }
  ],
  "result": null,
  "ranking": null
}
```

**주요 값**

| **이름** | **설명** |
| --- | --- |
| roundTitle | 이번 라운드의 제목. 돌아보기의 `title`과 같다 |
| remainingSeconds | 이 단계의 남은 시간(초) |
| readyCount | 완료한 사람 수. 봇과 연결이 끊긴 사람은 완료로 세고, 나간 사람은 빼고 센다. 화면에는 "1 / 3명 완료"처럼 보여주며, 전체 인원은 `players`에서 `hasLeft`가 `false`인 사람 수다 |
| players | 이번 판 참가자와 지금 방에 있는 사람 |
| me.rank | 지금 총자산으로 매긴 내 순위. 총자산이 같으면 순위도 같다 |
| me.tradeCount | 이번 라운드에 체결한 주문 수 |
| myClue.sharedIsTrue | 내가 공유한 것. 공유 전이면 `null` |
| companies.price | 지금 사고파는 가격 |
| companies.changeAmount / changeRate | 직전 거래가와 비교한 금액(원) / 비율(%) |
| companies.history | 차트용 가격 기록. `round` 0은 시작가 |
| rumors.summary | 거래 화면의 소문 요약 |
- 문장의 `**` 안쪽은 굵게 표시한다.
- 평가손익은 프론트가 `(price − avgPrice) × quantity`로 계산한다.
- 게임 시작 전 6일의 가격은 모든 판이 같으므로 프론트 코드(`frontend/src/game/market.ts`)에 적는다. 1라운드에 직전 가격이 없으면 `changeAmount`와 `changeRate`는 `null`이고, 이때는 시작 전 가격으로 계산해 보여준다.
- 대기실에는 `hasLeft`와 `isBot`이 모두 `false`인 사람만 보여준다.

**보내는 때**

| **데이터** | **보내는 때** | **그 외** |
| --- | --- | --- |
| `me` | 이번 판에 참여한 사람에게, 내 것만 | `null` |
| `myClue` | 게임 중, 내 것만 | `null` |
| `companies` | 게임 중과 게임이 끝난 뒤 | `[]` |
| `rumors` | 게임 중 `CHECK` 단계부터. 진실·거짓 여부는 뺀다 | `[]` |
| `result` | `RESULT` 단계에서만 | `null` |
| `ranking` | `FINISHED`에서만 | `null` |

`LOBBY`와 `FINISHED`에서는 `round`, `roundTitle`, `phase`, `remainingSeconds`도 `null`이다.

**`result` 모양**

```json
{
  "profits": [{ "playerId": 1, "profit": 182400 }],
  "events": [
    {
      "playerId": 1,
      "isTrue": true,
      "trueText": "병원 **8곳**이 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **늘었다.**",
      "effects": [
        { "companyId": 3, "changeRate": 18 },
        { "companyId": 4, "changeRate": 12 }
      ]
    }
  ]
}
```

- `profit`은 이번 라운드 손익(원), `effects`는 사건이 각 회사 주가에 준 영향(%)이다.
- 종목별 시세는 `companies`의 `price`, `changeRate`를 쓰고, `mood`가 있으면 이름 옆에 🔥나 🧊를 붙인다.

**`ranking` 모양**

```json
[{ "rank": 1, "playerId": 3, "totalAsset": 14582000, "profitRate": 45.82 }]
```

### **5) 소문 공유**

**`POST /api/rooms/:code/rumor`**

| **요청** | **타입** | **필수** | **설명** |
| --- | --- | --- | --- |
| isTrue | 참/거짓 | O | 진실이면 `true`, 거짓이면 `false` |

```json
{ "isTrue": false }
```

**응답 (200)**

```json
{ "isTrue": false, "isReady": true }
```

| **에러** | **언제** |
| --- | --- |
| 400 | `isTrue`가 없거나 참/거짓이 아님 |
| 409 | 이미 공유했거나 정보 공유 단계가 아님 |

공유하면 이 단계는 **자동으로 완료**된다. 시간 안에 공유하지 않으면 서버가 진실을 자동으로 공유한다.

### **5a) 단어 채팅**

**`POST /api/rooms/:code/chat`**

```json
{ "round": 1, "words": ["여우", "한빛드론", "떡상"] }
```

현재 라운드의 소문 확인 단계에서 완료를 누르기 전까지 보낼 수 있다. 기업명 4개, 참가자 닉네임 4개, 떡상·떡락·ㅋㅋㅋ·나이스·좋아·싫어 중 1~6개를 순서대로 고른다. 같은 단어를 반복할 수 있다.

성공 시 201과 `{"sent":true}`를 반환한다. 허용되지 않은 조합은 400, 라운드나 단계 불일치 또는 완료 후 요청은 409, 같은 사람이 1초 안에 다시 전송하면 429를 반환한다.

`CHECK` 동안 방 상태 응답의 `messages`에 `{"id":1,"playerId":3,"text":"여우 한빛드론 떡상"}` 형태로 전송 순서대로 표시된다. 거래 진입 시 메시지를 삭제한다.

### **6) 매수·매도**

**`POST /api/rooms/:code/trades`**

| **요청** | **타입** | **필수** | **설명** |
| --- | --- | --- | --- |
| companyId | 숫자 | O | 회사 번호 |
| side | 글자 | O | `BUY` 또는 `SELL` |
| quantity | 숫자 | O | 1 이상의 정수 |

```json
{ "companyId": 3, "side": "BUY", "quantity": 10 }
```

가격은 보내지 않는다. 서버가 현재 거래가로 계산한다. 프론트는 응답이 올 때까지 주문 버튼을 막는다.

**응답 (201)**

```json
{
  "cash": 9240000,
  "tradeCount": 1,
  "holding": { "companyId": 3, "quantity": 10, "avgPrice": 76000 }
}
```

| **에러** | **언제** |
| --- | --- |
| 400 | 수량이나 `side`가 잘못됨 |
| 404 | 회사를 찾을 수 없음 |
| 409 | 현금이나 보유 수량이 부족함 |
| 409 | 거래 단계가 아니거나 이미 거래를 종료함 |

### **7) 단계 완료**

**`POST /api/rooms/:code/ready`**

| **요청** | **타입** | **필수** | **설명** |
| --- | --- | --- | --- |
| phase | 글자 | O | 지금 보고 있는 단계. `CHECK`, `TRADE`, `RESULT` 중 하나 |

```json
{ "phase": "TRADE" }
```

**응답 (200)**

```json
{ "isReady": true }
```

| **에러** | **언제** |
| --- | --- |
| 400 | `phase` 값이 잘못됨 |
| 409 | 이미 다음 단계로 넘어감 |

"소문 확인 완료", "거래 종료", "다음 라운드" 버튼이 사용한다. 모두 완료하거나 시간이 끝나면 서버가 다음 단계로 넘긴다.

### **8) 나가기**

**`POST /api/rooms/:code/leave`**

요청 값은 없다.

**응답 (200)**

```json
{ "hasLeft": true }
```

| **언제 나갔나** | **처리** |
| --- | --- |
| 대기실, 게임이 끝난 뒤 | 자리를 비운다 |
| 게임 중 | 자리는 남기고 게임을 계속한다. 이후 진실을 자동 공유하고 거래는 하지 않는다 |
- 나간 사람이 방장이면 먼저 들어온 사람이 방장이 된다.
- 나간 뒤에는 같은 `token`을 쓸 수 없다. 프론트는 저장한 값을 지우고 홈으로 이동한다.

### **9) 이번 판 돌아보기**

**`GET /api/rooms/:code/review`**

요청 값은 없다. 게임이 끝난 뒤 한 번만 부르고, 라운드와 작성자 고르기는 프론트가 처리한다.

**응답 (200):** 실제로는 `rounds`에 6개 라운드, `events`에 사건 4개, `prices`에 회사 4개가 들어간다.

```json
{
  "rounds": [
    {
      "round": 1,
      "title": "온누리제약, 신약 ‘폴라’ 개발 착수!",
      "explanation": "참여 8곳 + 취소 2곳 = 10곳",
      "events": [
        {
          "playerId": 2,
          "isTrue": false,
          "trueText": "온누리제약의 임상 취소가 **2곳**에 그쳐 한빛드론과 태산드론의 공동 정비 예산이 **늘었다.**",
          "falseText": "온누리제약의 임상 취소가 **8곳**에 달해 한빛드론과 태산드론의 공동 정비 예산이 **삭감됐다.**",
          "effects": [
            { "companyId": 1, "changeRate": 12 },
            { "companyId": 2, "changeRate": 12 },
            { "companyId": 3, "changeRate": 6 }
          ]
        }
      ],
      "prices": [
        { "companyId": 3, "basePrice": 94240, "price": 94240, "correctionRate": 0 }
      ]
    }
  ]
}
```

`basePrice`는 기준가, `price`는 거래가, `correctionRate`는 수급 보정(과열·저평가, %)이다.

`trueText`는 실제 사건, `falseText`는 그 사건의 거짓 문장이다. `falseText`는 `isTrue`와 관계없이 항상 보낸다.

`isTrue`가 `false`면 작성자가 퍼뜨린 소문은 `falseText`다. 프론트는 이때만 "여우가 퍼뜨린 소문: …"처럼 실제 사건과 함께 보여준다.

| **에러** | **언제** |
| --- | --- |
| 409 | 게임이 아직 끝나지 않음 |

## **4. 연결 끊김 처리 (F13, F16)**

| **언제** | **기준** | **처리** |
| --- | --- | --- |
| 게임 중 | 상태 조회가 10초 동안 안 옴 | `isConnected`를 `false`로 바꾸고 기다리지 않고 진행한다. 같은 `token`으로 다시 조회하면 이어서 참여한다 |
| 대기실, 게임이 끝난 뒤 | 상태 조회가 2분 동안 안 옴 | 나가기와 똑같이 처리한다 |

방을 만들거나 참가할 때 `last_seen_at`을 현재 시각으로 저장하고, 상태 조회가 올 때마다 갱신한다.

서버는 현재 시각과 `last_seen_at`의 차이로 10초와 2분을 판단한다.

봇은 상태 조회를 하지 않으므로 `last_seen_at`이 `NULL`이고, 연결 끊김 검사에서 뺀다.

대기실 기준이 더 긴 이유는 친구에게 코드를 보내려고 다른 창을 보는 동안 브라우저가 조회를 늦출 수 있기 때문이다.
