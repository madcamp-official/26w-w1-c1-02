const polarTitles = [
  '폴라 개발 착수',
  '폭풍 속 시험 비행',
  '안전 심사와 운임 협상',
  '독점 입찰',
  '첫 출하를 앞두고',
  '출시일의 승부',
]

export function getRoundTitle(round: number, roundTitle?: string | null) {
  return roundTitle?.trim() || polarTitles[round - 1] || `${round}라운드`
}
