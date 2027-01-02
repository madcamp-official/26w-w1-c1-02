// 테스트 버전(mad-street)의 story.js에서 문장과 확률을 가져왔다.
// 이름 자리: {A} 주력 드론 회사, {B} 경쟁 드론 회사, {C} 온누리제약, {D} 하늘배송
// 등락률(%) 순서: A, B, C, D

// 이 순서가 DB companies 표의 번호 1~4와 같다.
export const COMPANIES = ['한빛드론', '태산드론', '온누리제약', '하늘배송']

type Card = { title: string; subtitle: string; text: string; summary: string }
type Outcome = Card & { rates: number[] }
// [갈래 1, 갈래 2]. 게임마다 하나가 진실이 되고, 나머지는 거짓 문장이 된다.
type Event = [Outcome, Outcome]
// 한 사실을 두 사건이 함께 설명하므로, 서로 비교하면 거짓말을 찾을 수 있다.
type Fact = { events: [Event, Event]; explanation?: [string, string] }

const chapters: { title: string; facts: [Fact, Fact] }[] = [
  {
    title: '온누리제약, 신약 ‘폴라’ 개발 착수!',
    facts: [
      {
        events: [
          [
            {
              title: '{A}',
              subtitle: '시험기 제어기 계약',
              text: '{D}이 {B} 대신 **{A}**과 시험기 제어기 독점 계약을 맺었다.',
              summary: '{D}, {B} 대신 **{A}**과 독점 계약',
              rates: [18, -13, 0, 0],
            },
            {
              title: '{B}',
              subtitle: '시험기 제어기 계약',
              text: '{D}이 {A} 대신 **{B}**과 시험기 제어기 독점 계약을 맺었다.',
              summary: '{D}, {A} 대신 **{B}**과 독점 계약',
              rates: [-13, 18, 0, 0],
            },
          ],
          [
            {
              title: '{A} 출고',
              subtitle: '{B} 라인 중단',
              text: '**{A}**이 {D} 시험기용 제어기 **전량을 출고**했다. {B}은 전용 라인을 멈췄다.',
              summary: '{A}, {D}에 **전량 출고**… {B} 라인 중단',
              rates: [7, -6, 0, 0],
            },
            {
              title: '{B} 출고',
              subtitle: '{A} 라인 중단',
              text: '**{B}**이 {D} 시험기용 제어기 **전량을 출고**했다. {A}은 전용 라인을 멈췄다.',
              summary: '{B}, {D}에 **전량 출고**… {A} 라인 중단',
              rates: [-6, 7, 0, 0],
            },
          ],
        ],
      },
      {
        explanation: ['참여 8곳 + 취소 2곳 = 10곳', '참여 2곳 + 취소 8곳 = 10곳'],
        events: [
          [
            {
              title: '8곳 참여',
              subtitle: '운송 물량 증가',
              text: '병원 **8곳**이 {C}의 폴라 신약 시험에 참여해 {D}의 운송 물량이 **늘었다.**',
              summary: '{C} 임상 **8곳 참여**, {D} 물량 증가',
              rates: [0, 0, 18, 12],
            },
            {
              title: '2곳 참여',
              subtitle: '운송 물량 감소',
              text: '병원 **2곳**만 {C}의 폴라 신약 시험에 참여해 {D}의 운송 물량이 **줄었다.**',
              summary: '{C} 임상 **2곳 참여**, {D} 물량 감소',
              rates: [0, 0, -17, -12],
            },
          ],
          [
            {
              title: '2곳 취소',
              subtitle: '정비 예산 증가',
              text: '{C}의 임상 취소가 **2곳**에 그쳐 {A}과 {B}의 공동 정비 예산이 **늘었다.**',
              summary: '{C} 임상 **2곳 취소**, {A}·{B} 정비 예산 증가',
              rates: [12, 12, 6, 0],
            },
            {
              title: '8곳 취소',
              subtitle: '정비 예산 삭감',
              text: '{C}의 임상 취소가 **8곳**에 달해 {A}과 {B}의 공동 정비 예산이 **삭감됐다.**',
              summary: '{C} 임상 **8곳 취소**, {A}·{B} 정비 예산 삭감',
              rates: [-14, -14, -8, 0],
            },
          ],
        ],
      },
    ],
  },
  {
    title: '하늘배송, 폭풍 속 첫 드론 시험 비행에 나선다!',
    facts: [
      {
        events: [
          [
            {
              title: '비행 성공',
              subtitle: '{B} 교체 무산',
              text: '{A} 제어기를 쓴 {D}이 첫 비행에 **성공해** {B}의 교체 투입이 **무산됐다.**',
              summary: '{A} 제어기로 {D} 비행 **성공**, {B} 투입 무산',
              rates: [12, -10, 0, 8],
            },
            {
              title: '비행 실패',
              subtitle: '{B} 교체 유력',
              text: '{A} 제어기를 쓴 {D}이 첫 비행에 **실패해** {B}의 교체 투입이 **유력해졌다.**',
              summary: '{A} 제어기로 {D} 비행 **실패**, {B} 투입 유력',
              rates: [-14, 9, 0, -9],
            },
          ],
          [
            {
              title: '2시 50분 도착',
              subtitle: '당일 시험 시작',
              text: '{D}의 첫 비행 도착 시각은 **오후 2시 50분**. {C}이 당일 시험을 **시작했다.**',
              summary: '{D} **2시 50분 도착**, {C} 당일 시험 시작',
              rates: [0, 0, 7, 5],
            },
            {
              title: '3시 20분 도착',
              subtitle: '당일 시험 취소',
              text: '{D}의 첫 비행 도착 시각은 **오후 3시 20분**. {C}이 당일 시험을 **취소했다.**',
              summary: '{D} **3시 20분 도착**, {C} 당일 시험 취소',
              rates: [0, 0, -8, -5],
            },
          ],
        ],
      },
      {
        explanation: ['합격 9상자 + 폐기 1상자 = 10상자', '합격 3상자 + 폐기 7상자 = 10상자'],
        events: [
          [
            {
              title: '9상자 합격',
              subtitle: '냉장 검사 결과',
              text: '{D}이 옮긴 {C}의 시료 중 **9상자**가 냉장 검사에 합격했다.',
              summary: '{D}이 운송한 {C} 시료 **9상자 합격**',
              rates: [0, 0, 13, 7],
            },
            {
              title: '3상자 합격',
              subtitle: '냉장 검사 결과',
              text: '{D}이 옮긴 {C}의 시료 중 **3상자**만 냉장 검사에 합격했다.',
              summary: '{D}이 운송한 {C} 시료 **3상자만 합격**',
              rates: [0, 0, -15, -8],
            },
          ],
          [
            {
              title: '1상자 폐기',
              subtitle: '공동 보증금 반환',
              text: '{C}의 폐기 시료가 **1상자**에 그쳐 {A}과 {B}이 공동 보증금을 **돌려받았다.**',
              summary: '{C} 시료 **1상자 폐기**, {A}·{B} 보증금 회수',
              rates: [7, 7, 3, 0],
            },
            {
              title: '7상자 폐기',
              subtitle: '공동 보증금 손실',
              text: '{C}의 시료 **7상자**가 폐기돼 {A}과 {B}이 공동 보증금을 **잃었다.**',
              summary: '{C} 시료 **7상자 폐기**, {A}·{B} 보증금 손실',
              rates: [-9, -9, -5, 0],
            },
          ],
        ],
      },
    ],
  },
  {
    title: '드론 안전 심사 시작… 폴라 운임 협상도 본격화',
    facts: [
      {
        events: [
          [
            {
              title: '{A} 1위',
              subtitle: '안전 심사 결과',
              text: '**{A}**이 안전 심사에서 {B}을 제치고 **1위**에 올랐다.',
              summary: '{A}, {B} 제치고 안전 심사 **1위**',
              rates: [11, -9, 0, 0],
            },
            {
              title: '{B} 1위',
              subtitle: '안전 심사 결과',
              text: '**{B}**이 안전 심사에서 {A}을 제치고 **1위**에 올랐다.',
              summary: '{B}, {A} 제치고 안전 심사 **1위**',
              rates: [-9, 11, 0, 0],
            },
          ],
          [
            {
              title: '{A} 가산점',
              subtitle: '{B} 가격 인하',
              text: '{D}의 입찰표에 **{A}**만 안전 **가산점**이 붙었다. {B}은 가격을 낮췄다.',
              summary: '{D} 입찰서 **{A}만 가산점**, {B} 가격 인하',
              rates: [5, -5, 0, 0],
            },
            {
              title: '{B} 가산점',
              subtitle: '{A} 가격 인하',
              text: '{D}의 입찰표에 **{B}**만 안전 **가산점**이 붙었다. {A}은 가격을 낮췄다.',
              summary: '{D} 입찰서 **{B}만 가산점**, {A} 가격 인하',
              rates: [-5, 5, 0, 0],
            },
          ],
        ],
      },
      {
        explanation: [
          '온누리제약 20만 원 + 하늘배송 80만 원 = 100만 원',
          '온누리제약 80만 원 + 하늘배송 20만 원 = 100만 원',
        ],
        events: [
          [
            {
              title: '20만 원 부담',
              subtitle: '{C} 운송비',
              text: '{C}이 운송비를 **20만 원**만 내고 나머지는 {D}이 부담한다.',
              summary: '{C} 운송비 **20만 원** 부담, 나머지는 {D}',
              rates: [0, 0, 11, -11],
            },
            {
              title: '80만 원 부담',
              subtitle: '{C} 운송비',
              text: '{C}이 운송비를 **80만 원**이나 내고 나머지는 {D}이 부담한다.',
              summary: '{C} 운송비 **80만 원** 부담, 나머지는 {D}',
              rates: [0, 0, -12, 11],
            },
          ],
          [
            {
              title: '80만 원 부담',
              subtitle: '정비 단가 인하',
              text: '{D}의 운송비 부담이 **80만 원**에 달해 {A}과 {B}의 정비 단가를 **깎았다.**',
              summary: '{D} 운송비 **80만 원** 부담, {A}·{B} 정비 단가 인하',
              rates: [-10, -10, 0, -5],
            },
            {
              title: '20만 원 부담',
              subtitle: '정비 단가 인상',
              text: '{D}의 운송비 부담이 **20만 원**에 그쳐 {A}과 {B}의 정비 단가를 **올렸다.**',
              summary: '{D} 운송비 **20만 원** 부담, {A}·{B} 정비 단가 인상',
              rates: [8, 8, 0, 4],
            },
          ],
        ],
      },
    ],
  },
  {
    title: '한빛드론·태산드론, 독점 양산 계약 놓고 격돌!',
    facts: [
      {
        events: [
          [
            {
              title: '{A} 낙찰',
              subtitle: '{B} 탈락',
              text: '{D}의 양산 독점 계약을 **{A}**이 따내고 {B}은 **탈락했다.**',
              summary: '{D} 양산 계약 **{A} 낙찰**, {B} 탈락',
              rates: [14, -12, 0, 0],
            },
            {
              title: '{B} 낙찰',
              subtitle: '{A} 탈락',
              text: '{D}의 양산 독점 계약을 **{B}**이 따내고 {A}은 **탈락했다.**',
              summary: '{D} 양산 계약 **{B} 낙찰**, {A} 탈락',
              rates: [-12, 14, 0, 0],
            },
          ],
          [
            {
              title: '{B} 환급',
              subtitle: '{A} 인력 증원',
              text: '{D}이 **{B}**에 입찰 보증금을 **돌려줬다.** {A}은 양산 인력을 늘렸다.',
              summary: '{D}, **{B}에 보증금 반환**… {A} 양산 인력 증원',
              rates: [5, -5, 0, 0],
            },
            {
              title: '{A} 환급',
              subtitle: '{B} 인력 증원',
              text: '{D}이 **{A}**에 입찰 보증금을 **돌려줬다.** {B}은 양산 인력을 늘렸다.',
              summary: '{D}, **{A}에 보증금 반환**… {B} 양산 인력 증원',
              rates: [-5, 5, 0, 0],
            },
          ],
        ],
      },
      {
        explanation: ['허가 8개 + 반려 2개 = 노선 10개', '허가 2개 + 반려 8개 = 노선 10개'],
        events: [
          [
            {
              title: '8개 노선 허가',
              subtitle: '판매 지역 확대',
              text: '{D}이 **8개** 노선을 허가받아 {C}의 폴라 판매 지역이 **확대됐다.**',
              summary: '{D} **8개 노선 허가**, {C} 판매 지역 확대',
              rates: [0, 0, 13, 15],
            },
            {
              title: '2개 노선 허가',
              subtitle: '판매 지역 축소',
              text: '{D}이 **2개** 노선만 허가받아 {C}의 폴라 판매 지역이 **축소됐다.**',
              summary: '{D} **2개 노선만 허가**, {C} 판매 지역 축소',
              rates: [0, 0, -14, -15],
            },
          ],
          [
            {
              title: '2개 노선 반려',
              subtitle: '충전소 증설 착수',
              text: '{D}의 반려 노선이 **2개**뿐이라 {A}과 {B}이 공동 충전소 증설에 **착수했다.**',
              summary: '{D} **2개 노선 반려**, {A}·{B} 충전소 증설 착수',
              rates: [8, 8, 0, 5],
            },
            {
              title: '8개 노선 반려',
              subtitle: '충전소 증설 취소',
              text: '{D}의 노선 **8개**가 반려돼 {A}과 {B}의 공동 충전소 증설이 **취소됐다.**',
              summary: '{D} **8개 노선 반려**, {A}·{B} 충전소 증설 취소',
              rates: [-11, -11, 0, -6],
            },
          ],
        ],
      },
    ],
  },
  {
    title: '온누리제약, 첫 출하 앞두고 폴라 예약 접수!',
    facts: [
      {
        explanation: ['통과 18대 + 반품 2대 = 20대', '통과 8대 + 반품 12대 = 20대'],
        events: [
          [
            {
              title: '18대 통과',
              subtitle: '정규 편성 확정',
              text: '{A}의 제어기 **18대**가 검수를 통과해 {D}이 정규 편성을 **확정했다.**',
              summary: '{A} 제어기 **18대 통과**, {D} 정규 편성',
              rates: [12, 0, 0, 10],
            },
            {
              title: '8대 통과',
              subtitle: '운항 축소',
              text: '{A}의 제어기 **8대**만 검수를 통과해 {D}이 운항을 **줄였다.**',
              summary: '{A} 제어기 **8대만 통과**, {D} 운항 축소',
              rates: [-15, 0, 0, -11],
            },
          ],
          [
            {
              title: '2대 반품',
              subtitle: '{B} 교체 물량 감소',
              text: '{D}이 {A}에 **2대**만 반품해 {B}의 긴급 교체 물량이 **줄었다.**',
              summary: '{D}, {A}에 **2대 반품**… {B} 교체 물량 감소',
              rates: [5, -12, 0, 0],
            },
            {
              title: '12대 반품',
              subtitle: '{B} 교체 물량 증가',
              text: '{D}이 {A}에 **12대**를 반품해 {B}의 긴급 교체 물량이 **늘었다.**',
              summary: '{D}, {A}에 **12대 반품**… {B} 교체 물량 증가',
              rates: [-7, 11, 0, 0],
            },
          ],
        ],
      },
      {
        explanation: ['예약 12건 × 5상자 = 60상자', '예약 4건 × 5상자 = 20상자'],
        events: [
          [
            {
              title: '12건 예약',
              subtitle: '배송편 추가',
              text: '{C}의 출시일 예약이 **12건**으로 늘어 {D}이 배송편을 **추가했다.**',
              summary: '{C} 예약 **12건**, {D} 배송편 추가',
              rates: [0, 0, 13, 11],
            },
            {
              title: '4건 예약',
              subtitle: '배송편 감축',
              text: '{C}의 출시일 예약이 **4건**으로 줄어 {D}이 배송편을 **감축했다.**',
              summary: '{C} 예약 **4건**, {D} 배송편 감축',
              rates: [0, 0, -14, -11],
            },
          ],
          [
            {
              title: '60상자 포장',
              subtitle: '보냉 장치 추가 발주',
              text: '{C}이 예약분 **60상자**를 포장해 {A}과 {B}에 보냉 장치를 **추가 발주했다.**',
              summary: '{C} 예약 **60상자**, {A}·{B}에 보냉 장치 추가 발주',
              rates: [7, 7, 5, 0],
            },
            {
              title: '20상자 포장',
              subtitle: '보냉 장치 발주 감소',
              text: '{C}의 예약분이 **20상자**에 그쳐 {A}과 {B}의 보냉 장치 발주가 **줄었다.**',
              summary: '{C} 예약 **20상자**, {A}·{B} 보냉 장치 발주 감소',
              rates: [-8, -8, -5, 0],
            },
          ],
        ],
      },
    ],
  },
  {
    title: '폴라 출시, 정오 전 첫 배송에 달렸다!',
    facts: [
      {
        explanation: [
          '낮 12시 전 도착(오전 11시 40분) → 오늘 출시',
          '낮 12시 후 도착(낮 12시 30분) → 출시 연기',
        ],
        events: [
          [
            {
              title: '폴라 출시',
              subtitle: '첫 배송 정시 도착',
              text: '{A} 제어기를 단 {D}의 첫 배송이 제시간에 도착해 {C}이 폴라를 **출시했다.**',
              summary: '{A} 제어기로 {D} 정시 배송, {C} **폴라 출시**',
              rates: [10, 0, 15, 12],
            },
            {
              title: '출시 연기',
              subtitle: '첫 배송 지연',
              text: '{A} 제어기를 단 {D}의 첫 배송이 늦어 {C}이 폴라 출시를 **연기했다.**',
              summary: '{A} 제어기 쓴 {D} 배송 지연, {C} **폴라 출시 연기**',
              rates: [-12, 0, -16, -13],
            },
          ],
          [
            {
              title: '11시 40분 도착',
              subtitle: '병원 추가 주문',
              text: '병원이 {D}의 첫 배송을 **오전 11시 40분**에 받아 {C}에 **추가 주문을 넣었다.**',
              summary: '{D} **11시 40분 도착**, 병원이 {C}에 추가 주문',
              rates: [0, 0, 8, 7],
            },
            {
              title: '12시 30분 도착',
              subtitle: '병원 위약금 청구',
              text: '병원이 {D}의 첫 배송을 **낮 12시 30분**에 받아 {C}에 **위약금을 청구했다.**',
              summary: '{D} **12시 30분 도착**, 병원이 {C}에 위약금 청구',
              rates: [0, 0, -10, -8],
            },
          ],
        ],
      },
      {
        events: [
          [
            {
              title: '{A}',
              subtitle: '해외 독점 공급권',
              text: '**{A}**이 {B}을 제치고 해외 드론 독점 공급권을 따냈다.',
              summary: '{A}, {B} 제치고 **해외 독점 공급권 획득**',
              rates: [13, -14, 0, 0],
            },
            {
              title: '{B}',
              subtitle: '해외 독점 공급권',
              text: '**{B}**이 {A}을 제치고 해외 드론 독점 공급권을 따냈다.',
              summary: '{B}, {A} 제치고 **해외 독점 공급권 획득**',
              rates: [-14, 13, 0, 0],
            },
          ],
          [
            {
              title: '{D} 배송망',
              subtitle: '{B} 해외 지점 폐쇄',
              text: '해외 독점사 **{A}**이 **{D}의 배송망**을 쓰기로 했다. {B}은 해외 지점을 닫았다.',
              summary: '{A}이 **{D} 배송망** 사용, {B} 해외 지점 폐쇄',
              rates: [5, -5, 0, 9],
            },
            {
              title: '자체 배송망',
              subtitle: '{A} 해외 지점 폐쇄',
              text: '해외 독점사 **{B}**이 {D} 대신 **자체 배송망**을 쓴다. {A}은 해외 지점을 닫았다.',
              summary: '{B}, {D} 대신 **자체 배송망** 사용… {A} 해외 지점 폐쇄',
              rates: [-5, 5, 0, -10],
            },
          ],
        ],
      },
    ],
  },
]

// 게임 한 판의 6라운드 이야기를 뽑는다. 앞 라운드 결과가 뒤 라운드 확률에 영향을 준다.
export function makeStory(random = Math.random) {
  return buildStory((chance) => random() < chance)
}

export function buildStory(roll: (chance: number) => boolean) {
  const lead = roll(0.5) ? 0 : 1 // 첫 시험기를 맡은 드론 회사
  const enrolled = roll(0.5)
  const onTime = roll(0.5)
  const cold = roll(enrolled ? 0.6 : 0.4)
  const top = roll(onTime ? 0.75 : 0.3)
  const lowFee = roll(cold ? 0.7 : 0.35)
  const retained = roll(0.15 + (onTime ? 0.25 : 0) + (top ? 0.45 : 0))
  const routes = roll(0.15 + (onTime ? 0.3 : 0) + (cold ? 0.35 : 0))
  const quality = roll(top === retained ? 0.75 : 0.4)
  const demand = roll(0.1 + (enrolled ? 0.25 : 0) + (lowFee ? 0.2 : 0) + (routes ? 0.35 : 0))
  const launched = roll(0.1 + (quality ? 0.45 : 0) + (routes ? 0.2 : 0) + (demand ? 0.15 : 0))
  const exported = roll(0.15 + (quality ? 0.4 : 0) + (demand ? 0.25 : 0))

  const winner = retained ? lead : 1 - lead // 양산을 맡은 드론 회사
  const results = [
    { main: 0, facts: [lead === 0, enrolled] },
    { main: lead, facts: [onTime, cold] },
    { main: lead, facts: [top, lowFee] },
    { main: lead, facts: [retained, routes] },
    { main: winner, facts: [quality, demand] },
    { main: winner, facts: [launched, exported] },
  ]

  return chapters.map(({ title, facts }, i) => {
    const { main, facts: outcomes } = results[i]
    return {
      title,
      explanation: facts
        .flatMap((fact, k) => fact.explanation?.[outcomes[k] ? 0 : 1] ?? [])
        .join(' · '),
      events: facts.flatMap((fact, k) =>
        fact.events.map(([first, second]) => {
          const [real, fake] = outcomes[k] ? [first, second] : [second, first]
          const [a, b, c, d] = real.rates
          return {
            true: fillNames(real, main),
            false: fillNames(fake, main),
            // COMPANIES와 같은 순서로 맞춘다.
            rates: main === 0 ? [a, b, c, d] : [b, a, c, d],
          }
        }),
      ),
    }
  })
}

// 문장의 {A}~{D} 자리에 회사 이름을 넣는다.
function fillNames(card: Card, main: number): Card {
  const fill = (text: string) =>
    text
      .replaceAll('{A}', COMPANIES[main])
      .replaceAll('{B}', COMPANIES[1 - main])
      .replaceAll('{C}', COMPANIES[2])
      .replaceAll('{D}', COMPANIES[3])
  return {
    title: fill(card.title),
    subtitle: fill(card.subtitle),
    text: fill(card.text),
    summary: fill(card.summary),
  }
}
