import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { placeOrder, readHoldings, type Holding, type Order } from './orders.ts'
import { readCompanies } from './prices.ts'
import { readEvents, stockValue } from './settlement.ts'

// 봇이 너무 강하면 줄이고, 너무 약하면 늘린다. 1이면 테스트 버전과 같은 금액을 쓴다.
// 1로 두면 봇끼리 과열을 키워 자산이 수억 원까지 불어나서 절반으로 줄였다.
const SPEND = 0.5
// 성격을 알아내도 말을 다 믿을 수는 없도록, 이 확률로 평소와 반대로 말한다.
const SURPRISE_CHANCE = 0.2

export type Effect = { companyId: number; changeRate: number }
type Rumor = { playerId: number; isTrue: boolean; effects: Effect[] }
type Company = { id: number; price: number; correction: { rate: number } }

// 봇이 회사 하나를 평가할 때 보는 것
type Signal = {
  clue: number // 내 카드의 진실: 호재 1, 악재 -1, 관련 없음 0
  votes: number // 남의 소문: 호재 수 - 악재 수
  good: number // 남의 소문 중 호재 수
  rate: number // 과열(+)·저평가(-) 비율(%)
  isHeld: boolean // 이미 가진 주식인지
}

type Personality = {
  // stake: 내 카드의 진실이 내 주식에 이득이면 +, 손해면 -, 상관없으면 0
  // clue: 내 카드에 담긴 호재 수 - 악재 수
  lies: (stake: number, clue: number, random: () => number) => boolean
  score: (signal: Signal) => number // 높을수록 사고 싶은 회사
  weights: number[] // 1등, 2등 회사에 총자산의 얼마를 넣을지(SPEND를 곱하기 전)
}

// 이름만 보고 알아채지 못하도록 봇의 이름과 따로 뽑는다.
export const PERSONALITIES: Record<string, Personality> = {
  // 가진 주식에 유리한 소문을 내고, 없는 주식에는 악재를 퍼뜨린다.
  선동가: {
    lies: (stake, clue) => (stake === 0 ? clue > 0 : stake < 0),
    score: ({ clue, votes, rate, isHeld }) =>
      clue * 20.3 + votes * 5 - rate * 0.55 + (isHeld ? 3 : 0),
    weights: [0.65, 0.2],
  },
  // 내 주식이 손해 볼 때만 거짓말하고, 내 카드를 믿고 한 회사에 크게 투자한다.
  큰손: {
    lies: (stake) => stake < 0,
    score: ({ clue, votes, rate }) => clue * 28 + votes * 6 - rate * 0.36,
    weights: [0.9],
  },
  // 대체로 진실을 말하고, 호재 소문이 몰린 회사를 따라 산다.
  추종자: {
    lies: (_stake, _clue, random) => random() < 0.2,
    score: ({ clue, votes, good, rate }) => good * 16 + votes * 9 + clue * 5.6 - rate * 0.14,
    weights: [0.8],
  },
  // 거짓말하지 않고, 과열된 회사를 피해 여러 회사에 나눠 산다.
  신중파: {
    lies: () => false,
    score: ({ clue, votes, rate, isHeld }) =>
      rate > 0 ? -Infinity : clue * 5.6 + votes * 3 - rate * 0.83 + (isHeld ? 3 : 1),
    weights: [0.3, 0.22, 0.15],
  },
}

// 봇 소문: 자기 카드와 가진 주식을 보고 진실을 말할지 정한다.
export function tellsTruth(
  personality: string,
  holdings: Holding[],
  effects: Effect[],
  random = Math.random,
) {
  let stake = 0
  let clue = 0
  for (const { companyId, changeRate } of effects) {
    const held = holdings.find((holding) => holding.companyId === companyId)
    clue += Math.sign(changeRate)
    if (held) stake += Math.sign(changeRate) * held.quantity * held.avgPrice
  }
  const lies = PERSONALITIES[personality].lies(stake, clue, random)
  return random() < SURPRISE_CHANCE ? lies : !lies
}

// 봇 거래: 소문이 모두 공개되면 봇마다 한 번씩 주문한다.
export async function tradeBots(connection: PoolConnection, round: RowDataPacket) {
  const [bots] = await connection.execute<RowDataPacket[]>(
    `SELECT game_players.id, player_id, personality, cash
     FROM game_players JOIN players ON players.id = player_id WHERE game_id = ? AND is_bot`,
    [round.game_id],
  )
  const rumors = await readEvents(connection, round.game_id, round.round_no)
  const companies = await readCompanies(connection, round.game_id)
  for (const bot of bots) {
    const holdings = await readHoldings(connection, bot.id)
    const wealth = bot.cash + stockValue(holdings, companies)
    const signals = readSignals(rumors, bot.player_id, holdings, companies)
    let cash: number = bot.cash
    for (const order of chooseOrders(bot.personality, wealth, holdings, companies, signals)) {
      cash = (await placeOrder(connection, round, { id: bot.id, cash }, order)).cash
    }
  }
}

// 회사마다 신호를 모은다. 사람도 볼 수 있는 자기 카드와 공개된 소문만 쓴다.
export function readSignals(
  rumors: Rumor[],
  playerId: number,
  holdings: Holding[],
  companies: Company[],
): Signal[] {
  return companies.map((company) => {
    const signal = { clue: 0, votes: 0, good: 0, rate: company.correction.rate }
    for (const rumor of rumors) {
      const effect = rumor.effects.find((effect) => effect.companyId === company.id)
      if (!effect) continue
      const direction = Math.sign(effect.changeRate)
      if (rumor.playerId === playerId) {
        signal.clue = direction
        continue
      }
      // 거짓 문장은 늘 실제와 반대 방향을 말한다. 봇은 거짓인지 모른 채 소문의 방향만 읽는다.
      const said = rumor.isTrue ? direction : -direction
      signal.votes += said
      if (said > 0) signal.good += 1
    }
    return { ...signal, isHeld: holdings.some((holding) => holding.companyId === company.id) }
  })
}

// 점수가 높은 회사를 정해진 비율만큼 갖도록 사고판다. 나머지는 모두 판다.
export function chooseOrders(
  personality: string,
  wealth: number,
  holdings: Omit<Holding, 'avgPrice'>[],
  companies: Company[],
  signals: Signal[],
  random = Math.random,
): Order[] {
  const { score, weights } = PERSONALITIES[personality]
  // 1. 점수를 매겨 줄을 세운다. 점수가 같으면 아무 회사나 고르도록 아주 작은 값을 더한다.
  const ranked = companies
    .map((company, i) => ({ company, score: score(signals[i]) + random() * 0.1 }))
    .sort((a, b) => b.score - a.score)
  // 2. 회사마다 가지고 싶은 수량과 지금 수량의 차이를 구한다.
  const changes = ranked.map(({ company, score }, i) => {
    const weight = score < 0.5 ? 0 : (weights[i] ?? 0) * SPEND // 매력이 없는 회사는 사지 않는다.
    const held = holdings.find((holding) => holding.companyId === company.id)?.quantity ?? 0
    return {
      companyId: company.id,
      change: Math.floor((wealth * weight) / company.price) - held,
    }
  })
  // 3. 현금이 모자라지 않도록 먼저 팔고 나서 산다.
  return changes
    .filter(({ change }) => change !== 0)
    .sort((a, b) => a.change - b.change)
    .map(({ companyId, change }) => ({
      companyId,
      side: change > 0 ? 'BUY' : 'SELL',
      quantity: Math.abs(change),
    }))
}
