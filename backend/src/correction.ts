// 플레이 테스트에서 재미를 조절할 때 이 숫자들을 바꾼다.
const CROWD_SIZE = 2 // 몇 명이 몰려야 과열·저평가가 생기는지
const BASE_RATE = 2 // 2명이 100만 원어치를 보유하거나 순매도할 때의 보정 폭(%)
const STREAK_MULTIPLIER = 1.8 // 같은 방향으로 다시 몰릴 때마다 적용할 배수
const MAX_RATE = 60 // 최대 몇 %까지 벌어지는지

// rate가 +면 과열, -면 저평가다. streak은 같은 쪽으로 몰린 연속 횟수다.
export type Correction = { rate: number; streak: number }

export type Market = {
  newsRate: number // 이번 라운드 사건들의 등락률 합(%)
  netAmount: number // 모두의 산 금액 - 판 금액
  buyers: number // 산 금액이 더 큰 사람 수
  sellers: number // 판 금액이 더 큰 사람 수
  holdingValue: number // 마감 보유 수량 × 라운드 시작 기준가
  holders: number // 라운드가 끝났을 때 주식을 가진 사람 수
}

// 과열·저평가 규칙: 위에서부터 먼저 맞는 것 하나만 적용한다.
export function nextCorrection(previous: Correction, market: Market): Correction {
  const isBuying = market.buyers >= CROWD_SIZE && market.netAmount > 0
  const isSelling = market.sellers >= CROWD_SIZE && market.netAmount < 0
  const isHot = previous.rate > 0
  const isCold = previous.rate < 0

  // 1. 호재가 아닌데 여럿이 팔면 저평가된다. 과열이었으면 바로 뒤집힌다.
  if (isSelling && market.newsRate <= 0) return grow(previous, market.netAmount, market.sellers)
  // 2. 순매도자가 있으면 기존 과열은 끊긴다. 새 매수세는 1회부터 시작한다.
  // 마감 보유액에 이번 매수분도 들어 있으므로 순매수액을 따로 더하지 않는다.
  const crowded = market.holders >= CROWD_SIZE && market.holdingValue > 0
  if (crowded && market.newsRate >= 0 && (market.sellers === 0 || isBuying)) {
    const prior = market.sellers === 0 ? previous : { rate: 0, streak: 0 }
    return grow(prior, market.holdingValue, market.holders)
  }
  // 3. 악재, 매도, 보유자 부족으로 과열 조건이 깨졌다.
  if (isHot) return { rate: 0, streak: 0 }
  // 4. 저평가는 호재가 나오거나 여럿이 사면 풀린다.
  if (isCold && (market.newsRate > 0 || isBuying)) return { rate: 0, streak: 0 }
  // 5. 나머지는 그대로 둔다.
  return previous
}

// 몰린 금액과 연속 횟수만큼 벌어진다. 방향이 바뀌면 횟수를 1부터 다시 센다.
function grow(previous: Correction, amount: number, participants: number): Correction {
  const direction = Math.sign(amount)
  const isSameWay = Math.sign(previous.rate) === direction
  const streak = isSameWay ? previous.streak + 1 : 1
  // 금액이 4배가 되면 보정 폭은 2배가 된다.
  const amountFactor = Math.sqrt(Math.abs(amount) / 1_000_000)
  const crowdFactor = 1 + (participants - CROWD_SIZE) * 0.5
  const streakFactor = STREAK_MULTIPLIER ** (streak - 1)
  const size = BASE_RATE * amountFactor * crowdFactor * streakFactor
  // 같은 쪽으로 적게 몰려도 이미 벌어진 만큼보다 줄어들지는 않는다.
  const atLeast = isSameWay ? Math.abs(previous.rate) : 0
  const rate = Math.min(MAX_RATE, Math.max(size, atLeast))
  return { rate: (direction * Math.round(rate * 100)) / 100, streak }
}

export function applyRate(price: number, rate: number) {
  return Math.round((price * (100 + rate)) / 100)
}
