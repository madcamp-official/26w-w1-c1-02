const polarTitles = [
  '온누리제약, 신약 ‘폴라’ 개발 착수!',
  '하늘배송, 폭풍 속 첫 드론 시험 비행에 나선다!',
  '드론 안전 심사 시작… 폴라 운임 협상도 본격화',
  '한빛드론·태산드론, 독점 양산 계약 놓고 격돌!',
  '온누리제약, 첫 출하 앞두고 폴라 예약 접수!',
  '폴라 출시, 정오 전 첫 배송에 달렸다!',
]

export function getRoundTitle(round: number, roundTitle?: string | null) {
  return roundTitle?.trim() || polarTitles[round - 1] || `${round}라운드`
}
