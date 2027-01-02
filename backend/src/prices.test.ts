import assert from 'node:assert/strict'
import test from 'node:test'
import { nextCorrection, type Correction, type Market } from './correction.ts'

const none = { rate: 0, streak: 0 }
const quiet = { newsRate: 0, netAmount: 0, buyers: 0, sellers: 0, holders: 3 }
const buy = (amount: number) => ({ ...quiet, netAmount: amount, buyers: 2 })
const sell = (amount: number) => ({ ...quiet, netAmount: -amount, sellers: 2 })

function check(previous: Correction, market: Market, rate: number, streak: number) {
  assert.deepEqual(nextCorrection(previous, market), { rate, streak })
}

test('a crowd of two or more makes the price hot or cold', () => {
  check(none, buy(5_000_000), 4.47, 1)
  check(none, { ...buy(5_000_000), buyers: 1 }, 0, 0)
  check(none, sell(5_000_000), -4.47, 1)
  // 두 명이 사도 한 명이 더 많이 팔면 몰린 것이 아니다.
  check(none, { ...quiet, netAmount: -1_000_000, buyers: 2, sellers: 1 }, 0, 0)
})

test('amount has diminishing returns and only traders on the net side count', () => {
  check(none, buy(1_000_000), 2, 1)
  check(none, buy(2_000_000), 2.83, 1)
  check(none, buy(4_000_000), 4, 1)
  check(none, buy(9_000_000), 6, 1)
  check(none, { ...buy(4_000_000), buyers: 3, sellers: 1 }, 6, 1)
  check(none, { ...buy(4_000_000), buyers: 4 }, 8, 1)
  check(none, { ...sell(4_000_000), sellers: 3, buyers: 1 }, -6, 1)
  check(none, { ...sell(4_000_000), sellers: 4 }, -8, 1)
  check(none, { ...quiet, buyers: 2, sellers: 2 }, 0, 0)
})

test('crowding again grows faster, never shrinks and stops at 60%', () => {
  const hot = { rate: 10, streak: 1 }
  check(hot, buy(9_000_000), 12, 2)
  check(hot, buy(100_000), 10, 2)
  check(hot, buy(250_000_000), 60, 2)
  check({ rate: -10, streak: 1 }, sell(250_000_000), -60, 2)
})

test('the last holder takes the crash when the others sell', () => {
  check({ rate: 12, streak: 1 }, { ...sell(4_000_000), holders: 1 }, -4, 1)
  check({ rate: 12, streak: 1 }, { ...sell(4_000_000), newsRate: -17, holders: 1 }, -4, 1)
  // 두 명 중 한 명만 팔아도 들고 있는 사람이 한 명이면 거품이 꺼진다.
  check({ rate: 12, streak: 1 }, { ...sell(2_000_000), sellers: 1, holders: 1 }, 0, 0)
})

test('opposite news clears the correction and quiet rounds keep it', () => {
  const hot = { rate: 12, streak: 2 }
  const cold = { rate: -12, streak: 2 }
  check(hot, { ...quiet, newsRate: -5 }, 0, 0)
  check(hot, { ...buy(5_000_000), newsRate: -5 }, 0, 0)
  check(hot, { ...sell(5_000_000), newsRate: 5 }, 0, 0)
  check(cold, { ...quiet, newsRate: 5 }, 0, 0)
  check(hot, quiet, 12, 2)
  check(cold, { ...quiet, holders: 0 }, -12, 2)
})
