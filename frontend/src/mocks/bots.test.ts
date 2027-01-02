import { expect, test } from 'vitest'
import { botNames, planOrders, sentiment, sharesTruth } from './bots'
import { companies, initialPortfolio, execute } from './market'
import { cards } from './scenarios'
import { newMatch, settle } from './settlement'

const neutral = () => 0.5
const view = {
  bot: '여우' as const,
  round: 2,
  rank: 2,
  account: initialPortfolio(),
  stocks: companies,
  clue: cards(2, 1).true.text,
  rumors: [],
  history: [],
}

test('성향별 거짓말 확률 경계와 경쟁사에 미치는 반대 방향의 신호', () => {
  for (const [i, threshold] of [0.65, 0.4, 0.25].entries()) {
    expect(sharesTruth(botNames[i], () => threshold - 0.001)).toBe(false)
    expect(sharesTruth(botNames[i], () => threshold)).toBe(true)
  }
  for (let round = 1; round <= 6; round++) {
    for (let i = 0; i < 4; i++) {
      const pair = cards(round, i)
      const signals = companies.map((c) => sentiment(pair.true.text, c.name))
      expect(signals.some(Boolean)).toBe(true)
      expect(companies.map((c) => sentiment(pair.false.text, c.name))).toEqual(
        signals.map((s) => (s === 0 ? 0 : -s)),
      )
    }
  }
  expect(companies.map((c) => sentiment(cards(1, 2).true.text, c.name))).toEqual([1, -1, 0, 0])
})

test('여우가 지난 발언을 바탕으로 같은 소문의 신뢰도를 다르게 판단한다', () => {
  const decide = (isTrue: boolean) =>
    planOrders(
      {
        ...view,
        round: 5,
        clue: '',
        stocks: [companies[0]],
        rumors: [{ playerId: 1, text: cards(2, 0).true.text }],
        history: Array.from({ length: 4 }, () => ({ playerId: 1, isTrue })),
      },
      neutral,
    )
  expect(decide(true)[0]?.side).toBe('BUY')
  expect(decide(false)).toEqual([])
})

test('고래는 악재 종목을 먼저 팔고 유망 종목 하나에 최대 95%까지 투자한다', () => {
  const account = initialPortfolio()
  execute(account, { side: 'BUY', companyId: 2, quantity: 310 }, companies)
  const orders = planOrders({ ...view, bot: '고래', account, clue: cards(1, 2).true.text }, neutral)
  expect(orders).toEqual([
    { side: 'SELL', companyId: 2, quantity: 310 },
    { side: 'BUY', companyId: 1, quantity: 175 },
  ])
  for (const order of orders) expect(execute(account, order, companies).ok).toBe(true)
  expect(account.cash).toBe(550000)
})

test('불개미도 마지막에는 과열을 경계하고 선두보다 하위권에서 더 투자한다', () => {
  const decide = (round: number, rank: number, clue = '') =>
    planOrders({ ...view, bot: '불개미', round, rank, clue, stocks: [companies[2]] }, neutral)
  expect(decide(4, 1)).toHaveLength(1)
  expect(decide(6, 1)).toEqual([])
  const clue = cards(6, 2).true.text
  expect(decide(6, 1, clue)[0].quantity).toBeLessThan(decide(6, 4, clue)[0].quantity)
})

test('6라운드 동안 봇이 매도와 재투자를 하고 중복 정산으로 추가 주문하지 않는다', () => {
  const match = newMatch()
  const players = companies.map((_, i) => ({
    playerId: i + 1,
    isBot: i > 0,
    account: initialPortfolio(),
    shared: i % 2 === 0,
  }))
  for (let round = 1; round <= 6; round++) {
    match.round = round
    settle(match, players)
    const snapshot = structuredClone(players)
    settle(match, players)
    expect(players).toEqual(snapshot)
    expect(players[0].account).toEqual(initialPortfolio())
    for (const { account } of players.slice(1)) {
      expect(account.cash).toBeGreaterThanOrEqual(0)
      expect(account.holdings.every((h) => h.quantity > 0)).toBe(true)
    }
    if (round === 1) expect(players[2].account.holdings[0]?.companyId).toBe(1)
    if (round === 3) expect(players[2].account.holdings.some((h) => h.companyId === 3)).toBe(false)
  }
  expect(players.slice(1).every((p) => p.account.tradeCount > 1)).toBe(true)
})
