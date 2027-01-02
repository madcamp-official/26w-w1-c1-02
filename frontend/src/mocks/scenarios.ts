import { clues } from './clues'
import { companies } from './market'

// Development scenarios only. Each row supplies a distinct private pair per seat.
export const stories = [
  ['첫 시험기', '참여 8곳 + 취소 2곳 = 10곳'],
  ['냉장 운송', '냉장 운송 인증이 끝나면서 배송 경로가 바뀌었어요.'],
  ['긴급 점검', '부품 결함이 발견돼 대체 기종의 주문이 늘었어요.'],
  ['수출 계약', '해외 인증이 통과되면서 수출 물량이 늘었어요.'],
  ['항로 폐쇄', '해안 항로가 막혀 내륙 운송 비용이 올랐어요.'],
  ['최종 승인', '신약 판매 승인과 함께 운송 계약이 확정됐어요.'],
]
const pairs = [
  [
    ['인증 통과', '인증 보류'],
    ['추가 발주', '주문 취소'],
    ['납품 지연', '조기 납품'],
    ['노선 확대', '노선 축소'],
  ],
  [
    ['운항 중지', '운항 재개'],
    ['대체 수주', '수주 실패'],
    ['검체 손실', '검체 보존'],
    ['비용 증가', '비용 절감'],
  ],
  [
    ['수출 개시', '수출 중단'],
    ['계약 해지', '계약 연장'],
    ['승인 획득', '승인 반려'],
    ['물량 증가', '물량 감소'],
  ],
  [
    ['항로 폐쇄', '항로 개통'],
    ['내륙 투입', '투입 취소'],
    ['공급 지연', '공급 정상'],
    ['비용 급등', '비용 하락'],
  ],
  [
    ['공급 확정', '공급 불발'],
    ['입찰 탈락', '입찰 성공'],
    ['판매 승인', '판매 보류'],
    ['독점 계약', '계약 결렬'],
  ],
]
const topics = [
  ['냉장 수송 인증', '저온 센서', '임상 검체', '산간 배송'],
  ['주력 기종', '대체 기종', '임상 검체', '긴급 정비'],
  ['해외 시장', '현지 유통', '해외 품목', '수출 배송'],
  ['해안 비행', '예비 기종', '원료 수급', '우회 배송'],
  ['제어 장비', '최종 공급', '신약 허가', '의약품 배송'],
]
export function cards(round: number, seat: number) {
  if (round === 1) return clues[seat]
  const titlePair = pairs[round - 2][seat]
  const subtitle = topics[round - 2][seat]
  const card = (title: string) => ({
    title,
    subtitle,
    text: companies[seat].name + ' 소식 · ' + subtitle + ' **' + title + '**',
    summary: subtitle + ' **' + title + '**',
  })
  return { true: card(titlePair[0]), false: card(titlePair[1]) }
}
const changes = [
  [
    [0, 0, 18, 12],
    [12, 12, 6, 0],
    [18, -13, 0, 0],
    [7, -6, 0, 0],
  ],
  [
    [9, 0, 0, 4],
    [0, 8, 0, 0],
    [0, 0, -7, -3],
    [0, 0, 0, 12],
  ],
  [
    [-15, 0, 0, -4],
    [0, 13, 0, 0],
    [0, 0, -8, 0],
    [0, 0, 0, -5],
  ],
  [
    [11, 0, 0, 0],
    [0, -9, 0, 0],
    [0, 0, 14, 5],
    [0, 0, 0, 8],
  ],
  [
    [-8, 0, 0, 0],
    [0, 10, 0, 0],
    [0, 0, -6, 0],
    [0, 0, 0, -11],
  ],
  [
    [13, 0, 0, 0],
    [0, -11, 0, 0],
    [0, 0, 18, 0],
    [0, 0, 0, 11],
  ],
]
export function effects(round: number, seat: number) {
  return changes[round - 1][seat].flatMap((changeRate, i) =>
    changeRate ? [{ companyId: companies[i].companyId, changeRate }] : [],
  )
}
