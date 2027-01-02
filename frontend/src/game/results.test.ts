import { expect, test } from 'vitest'
import { spotlight } from './results'
import { execute } from '../mocks/market'
import { newMatch, rank, settle } from '../mocks/settlement'

test('가장 큰 손익은 절댓값 기준이며 동률이나 전원 보합이면 생략한다', () => {
  const profits = (...values: number[]) => values.map((profit, playerId) => ({ profit, playerId }))
  expect(spotlight(profits(5, -6, 0))?.profit).toBe(-6)
  expect(spotlight(profits(7, -6, 0))?.profit).toBe(7)
  expect(spotlight(profits(5, -5, 1))).toBeNull()
  expect(spotlight(profits(0, 0))).toBeNull()
})
function player(cash: number, playerId: number) {
  return { playerId, account: { cash, tradeCount: 0, holdings: [] }, isBot: false, shared: false }
}
test('공동 1위 다음 참가자는 3위로 표시한다', () => {
  expect(rank([9, 10, 10, 8].map(player), []).map((p) => p.rank)).toEqual([1, 1, 3, 4])
})
test('정산을 중복 적용하지 않고 마지막 라운드에는 기준가로 평가한다', () => {
  const match = newMatch()
  const players = Array.from({ length: 4 }, (_, i) => player(10000000, i))
  for (let i = 1; i <= 6; i++) {
    match.round = i
    settle(match, players)
    settle(match, players)
    expect(match.rounds).toHaveLength(i)
    expect(match.stocks.every((stock) => stock.mood === null)).toBe(true)
    expect(match.result?.events[0]).not.toHaveProperty('falseText')
    expect(match.rounds[i - 1].events[0].falseText).toBeTruthy()
  }
  for (const p of match.rounds[5].prices) {
    expect(p.correctionRate).toBe(0)
    expect(p.price).toBe(p.basePrice)
  }
  expect(match.ranking).toHaveLength(4)
})

test('보정이 생기거나 반전·해제될 때만 종목 표시가 달라진다', () => {
  const match = newMatch()
  const players = Array.from({ length: 4 }, (_, i) => player(10000000, i))
  const moods = () => match.stocks.map((stock) => stock.mood)
  expect(moods()).toEqual([null, null, null, null])
  for (const [i, mood] of ['HOT', 'HOT', 'COLD', null].entries()) {
    match.round = i + 1
    if (i === 0 || i === 2) {
      for (const p of players.slice(0, 2)) {
        execute(
          p.account,
          { companyId: 1, side: i === 0 ? 'BUY' : 'SELL', quantity: 10 },
          match.stocks,
        )
      }
    }
    settle(match, players)
    expect(moods()).toEqual([mood, null, null, null])
  }
})
