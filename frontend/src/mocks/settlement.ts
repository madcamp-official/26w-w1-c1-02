import { applyRate, nextCorrection } from '../../../backend/src/correction'
import { getRoundTitle } from '../game/roundTitle'
import type { Company, Portfolio } from '../game/market'
import type { Rank, ReviewRound, Result } from '../game/results'
import { cards, explanations, effects } from './scenarios'
import { type Bot, planOrders } from './bots'
import { execute, companies } from './market'

export function newMatch() {
  return {
    round: 1,
    corrections: companies.map(() => ({ rate: 0, streak: 0 })),
    positions: new Map<number, number[]>(),
    stocks: structuredClone(companies),
    rounds: [] as ReviewRound[],
    result: null as Result | null,
    ranking: [] as Rank[],
  }
}
export type Match = ReturnType<typeof newMatch>
type Participant = { playerId: number; account: Portfolio; shared: boolean | null; bot?: Bot }
export function assets(player: Participant, stocks: Company[]) {
  return player.account.holdings.reduce(
    (sum, h) => sum + h.quantity * (stocks.find((c) => c.companyId === h.companyId)?.price ?? 0),
    player.account.cash,
  )
}
export function rank(players: Participant[], stocks: Company[]): Rank[] {
  const rows = players
    .map((p) => ({ playerId: p.playerId, totalAsset: assets(p, stocks) }))
    .sort((a, b) => b.totalAsset - a.totalAsset)
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((r) => r.totalAsset === row.totalAsset) + 1,
    profitRate: (row.totalAsset / 10000000 - 1) * 100,
  }))
}
export function settle(match: Match, players: Participant[]) {
  const { round, stocks, rounds } = match
  if (rounds.length >= round) return
  const before = players.map((p) => assets(p, stocks))
  const rumors = players.map((p, i) => ({
    playerId: p.playerId,
    text: cards(round, i)[p.shared === false ? 'false' : 'true'].text,
  }))
  const history = rounds.flatMap((r) =>
    r.events.map(({ playerId, isTrue }) => ({ playerId, isTrue })),
  )
  players.forEach((p, i) => {
    if (!p.bot) return
    const orders = planOrders({
      bot: p.bot,
      account: p.account,
      stocks,
      round,
      rank: match.ranking.find((r) => r.playerId === p.playerId)?.rank ?? 1,
      clue: cards(round, i).true.text,
      rumors: rumors.filter((r) => r.playerId !== p.playerId),
      history,
    })
    for (const order of orders) execute(p.account, order, stocks)
  })
  const events = players.map((p, i) => {
    const pair = cards(round, i)
    return {
      playerId: p.playerId,
      isTrue: p.shared ?? true,
      trueText: pair.true.text,
      falseText: pair.false.text,
      effects: effects(round, i),
    }
  })
  // 라운드 내 체결가는 고정이므로 보유량 차이로 순매수액을 계산한다.
  const positions = new Map(
    players.map(({ playerId, account }) => [
      playerId,
      stocks.map(
        (stock) => account.holdings.find((h) => h.companyId === stock.companyId)?.quantity ?? 0,
      ),
    ]),
  )
  const prices = stocks.map((stock, i) => {
    const { companyId, price: previous } = stock
    const delta = events
      .flatMap((e) => e.effects)
      .filter((e) => e.companyId === companyId)
      .reduce((n, e) => n + e.changeRate, 0)
    const openingBase = rounds.at(-1)?.prices[i].basePrice ?? previous
    const basePrice = applyRate(openingBase, delta)
    const held = Array.from(positions.values(), (q) => q[i]).filter((q) => q > 0)
    const net = Array.from(
      positions,
      ([id, quantities]) => (quantities[i] - (match.positions.get(id)?.[i] ?? 0)) * previous,
    )
    match.corrections[i] =
      round === 6
        ? { rate: 0, streak: 0 }
        : nextCorrection(match.corrections[i], {
            newsRate: delta,
            netAmount: net.reduce((sum, amount) => sum + amount, 0),
            buyers: net.filter((amount) => amount > 0).length,
            sellers: net.filter((amount) => amount < 0).length,
            holders: held.length,
            holdingValue: held.reduce((sum, q) => sum + q, 0) * openingBase,
          })
    const correctionRate = match.corrections[i].rate
    const price = applyRate(basePrice, correctionRate)
    stock.changeAmount = price - previous
    stock.changeRate = (stock.changeAmount / previous) * 100
    stock.price = price
    stock.mood = correctionRate > 0 ? 'HOT' : correctionRate < 0 ? 'COLD' : null
    stock.history.push({ round, price })
    return { companyId, price, basePrice, correctionRate }
  })
  match.positions = positions
  const title = getRoundTitle(round)
  const explanation = explanations[round - 1]
  rounds.push({ round, title, explanation, events, prices })
  match.result = {
    profits: players.map((p, i) => ({
      playerId: p.playerId,
      profit: assets(p, stocks) - before[i],
    })),
    events: events.map(({ playerId, isTrue, trueText, effects }) => ({
      playerId,
      isTrue,
      trueText,
      effects,
    })),
  }
  match.ranking = rank(players, stocks)
}
