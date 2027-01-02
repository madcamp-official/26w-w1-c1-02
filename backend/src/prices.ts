import type { PoolConnection, RowDataPacket } from 'mysql2/promise'

// 플레이 테스트에서 재미를 조절할 때 이 숫자들을 바꾼다.
const CROWD_SIZE = 2 // 몇 명이 몰려야 과열·저평가가 생기는지
const RATE_PER_MILLION = 2 // 몰린 금액 100만 원당 몇 %인지
const MAX_RATE = 60 // 최대 몇 %까지 벌어지는지

// rate가 +면 과열, -면 저평가다. streak은 같은 쪽으로 몰린 연속 횟수다.
export type Correction = { rate: number; streak: number }

export type Market = {
  newsRate: number // 이번 라운드 사건들의 등락률 합(%)
  netAmount: number // 모두의 산 금액 - 판 금액
  buyers: number // 산 금액이 더 큰 사람 수
  sellers: number // 판 금액이 더 큰 사람 수
  holders: number // 라운드가 끝났을 때 주식을 가진 사람 수
}

// 과열·저평가 규칙: 위에서부터 먼저 맞는 것 하나만 적용한다.
export function nextCorrection(previous: Correction, market: Market): Correction {
  const isBuying = market.buyers >= CROWD_SIZE && market.netAmount > 0
  const isSelling = market.sellers >= CROWD_SIZE && market.netAmount < 0
  const isHot = previous.rate > 0
  const isCold = previous.rate < 0

  // 1. 호재가 아닌데 여럿이 팔면 저평가된다. 과열이었으면 바로 뒤집힌다.
  if (isSelling && market.newsRate <= 0) return grow(previous, market.netAmount)
  // 2. 악재가 아닌데 여럿이 사면 과열된다. 저평가였으면 바로 뒤집힌다.
  if (isBuying && market.newsRate >= 0) return grow(previous, market.netAmount)
  // 3. 과열은 악재가 나오거나, 여럿이 팔거나, 들고 있는 사람이 적어지면 꺼진다.
  if (isHot && (market.newsRate < 0 || isSelling || market.holders < CROWD_SIZE)) {
    return { rate: 0, streak: 0 }
  }
  // 4. 저평가는 호재가 나오거나 여럿이 사면 풀린다.
  if (isCold && (market.newsRate > 0 || isBuying)) return { rate: 0, streak: 0 }
  // 5. 나머지는 그대로 둔다.
  return previous
}

// 몰린 금액과 연속 횟수만큼 벌어진다. 방향이 바뀌면 횟수를 1부터 다시 센다.
function grow(previous: Correction, netAmount: number): Correction {
  const direction = Math.sign(netAmount)
  const isSameWay = Math.sign(previous.rate) === direction
  const streak = isSameWay ? previous.streak + 1 : 1
  const size = (Math.abs(netAmount) / 1_000_000) * RATE_PER_MILLION * streak
  // 같은 쪽으로 적게 몰려도 이미 벌어진 만큼보다 줄어들지는 않는다.
  const atLeast = isSameWay ? Math.abs(previous.rate) : 0
  const rate = Math.min(MAX_RATE, Math.max(size, atLeast))
  return { rate: (direction * Math.round(rate * 100)) / 100, streak }
}

export function applyRate(price: number, rate: number) {
  return Math.round((price * (100 + rate)) / 100)
}

// 회사마다 시작가부터 지금까지의 가격 기록을 읽는다.
export async function readCompanies(connection: PoolConnection, gameId: number) {
  const [companies] = await connection.execute<RowDataPacket[]>(
    'SELECT id, name, start_price FROM companies ORDER BY id',
  )
  const [prices] = await connection.execute<RowDataPacket[]>(
    `SELECT round_no, company_id, base_price, trade_price, correction_rate, streak
     FROM round_prices JOIN rounds ON rounds.id = round_id
     WHERE game_id = ? ORDER BY round_no`,
    [gameId],
  )
  return companies.map((company) => {
    const mine = prices.filter((price) => price.company_id === company.id)
    const last = mine.at(-1)
    const history: { round: number; price: number }[] = [
      { round: 0, price: company.start_price },
      ...mine.map((price) => ({ round: price.round_no, price: price.trade_price })),
    ]
    return {
      id: company.id as number,
      name: company.name as string,
      price: history[history.length - 1].price, // 지금 사고파는 가격
      basePrice: (last?.base_price ?? company.start_price) as number,
      correction: { rate: last?.correction_rate ?? 0, streak: last?.streak ?? 0 } as Correction,
      history,
    }
  })
}
