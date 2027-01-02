import { expect, test } from 'vitest'
import { botNames, pickBots, planOrders, sentiment, sharesTruth } from './bots'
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
  for (const [i, threshold] of [0.65, 0.4, 0.25, 0.1, 0.55, 0.2].entries()) {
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
    planOrders(
      { ...view, bot: '불개미', round, rank, clue, stocks: [{ ...companies[2], mood: 'HOT' }] },
      neutral,
    )
  expect(decide(4, 1)).toHaveLength(1)
  expect(decide(6, 1)).toEqual([])
  const clue = cards(6, 2).true.text
  expect(decide(6, 1, clue)[0].quantity).toBeLessThan(decide(6, 4, clue)[0].quantity)
})

test('6라운드 동안 봇이 매도와 재투자를 하고 중복 정산으로 추가 주문하지 않는다', () => {
  const match = newMatch()
  const players = companies.map((_, i) => ({
    playerId: i + 1,
    bot: i ? botNames[i - 1] : undefined,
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

test('사람의 닉네임과 겹치지 않게 4명까지 중복 없이 뽑는다', () => {
  expect(pickBots(['지민'], () => 0.999)).toEqual(['부엉이', '상어', '거북이'])
  expect(pickBots(['여우', '고래'], () => 0)).toEqual(['불개미', '거북이'])
  expect(pickBots(['가', '나', '다', '라'])).toEqual([])
})

test('거북이는 종목당 30%로 분산하고 상어는 하락한 저평가 종목을 선호한다', () => {
  const orders = planOrders({ ...view, bot: '거북이', clue: cards(1, 1).true.text }, neutral)
  expect(orders.length).toBeGreaterThan(1)
  const costs = orders.map((o) => o.quantity * companies[o.companyId - 1].price)
  expect(Math.max(...costs)).toBeLessThanOrEqual(3000000)
  expect(costs.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(6500000)
  const stocks = structuredClone(companies)
  stocks[1].mood = 'COLD'
  const shark = planOrders({ ...view, bot: '상어', clue: '', stocks }, neutral)
  expect(shark[0]).toEqual({ companyId: 2, quantity: 187, side: 'BUY' })
})

test('부엉이는 신뢰가 쌓인 발언을 더 크게 반영하고 반복된 거짓말은 반대로 해석한다', () => {
  const decide = (past: boolean[], text: string) =>
    planOrders(
      {
        ...view,
        bot: '부엉이',
        round: 4,
        clue: '',
        stocks: [companies[0]],
        rumors: [{ playerId: 1, text }],
        history: past.map((isTrue) => ({ playerId: 1, isTrue })),
      },
      neutral,
    )
  const pair = cards(2, 0)
  expect(decide([true, true, true], pair.true.text)[0].quantity).toBeGreaterThan(
    decide([], pair.true.text)[0].quantity,
  )
  expect(decide([false, false, false], pair.true.text)).toEqual([])
  expect(decide([false, false, false], pair.false.text)[0].side).toBe('BUY')
})

test('새 봇은 좌석과 무관하게 자신의 전략으로 6라운드를 마친다', () => {
  const match = newMatch()
  const bots = pickBots(['지민'], () => 0.999)
  const players = companies.map((_, i) => ({
    playerId: i + 1,
    bot: i ? bots[i - 1] : undefined,
    account: initialPortfolio(),
    shared: true,
  }))
  for (let round = 1; round <= 6; round++) {
    match.round = round
    const prices = match.stocks.map((s) => s.price)
    settle(match, players)
    const turtle = players[3].account
    const positions = turtle.holdings.map((h) => h.quantity * prices[h.companyId - 1])
    const assets = turtle.cash + positions.reduce((a, b) => a + b, 0)
    expect(turtle.cash).toBeGreaterThanOrEqual(assets * 0.35)
    for (const amount of positions) expect(amount).toBeLessThanOrEqual(assets * 0.3)
  }
  expect(match.ranking).toHaveLength(4)
  expect(players.slice(1).every((p) => p.account.tradeCount > 0)).toBe(true)
})
