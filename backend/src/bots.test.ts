import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseOrders, readSignals, tellsTruth } from './bots.ts'

const good = [{ companyId: 1, changeRate: 18 }]
const bad = [{ companyId: 1, changeRate: -17 }]
const held = [{ companyId: 1, quantity: 10, avgPrice: 100 }]

test('each personality lies for its own reason', () => {
  // 선동가: 가진 주식은 좋게, 없는 주식은 나쁘게 말한다.
  assert.equal(tellsTruth('선동가', held, good), true)
  assert.equal(tellsTruth('선동가', held, bad), false)
  assert.equal(tellsTruth('선동가', [], good), false)
  assert.equal(tellsTruth('선동가', [], bad), true)
  // 큰손: 내 주식이 손해 볼 때만 거짓말한다.
  assert.equal(tellsTruth('큰손', held, bad), false)
  assert.equal(tellsTruth('큰손', [], good), true)
  // 추종자와 신중파는 항상 진실을 말한다.
  assert.equal(tellsTruth('추종자', held, bad), true)
  assert.equal(tellsTruth('신중파', held, bad), true)
})

const early = { round: 1, rank: 1 }
const companies = [
  { id: 1, price: 100, correction: { rate: 0 } },
  { id: 2, price: 50, correction: { rate: 0 } },
]
const rumors = [
  { playerId: 1, isTrue: true, effects: [{ companyId: 1, changeRate: 18 }] },
  { playerId: 2, isTrue: false, effects: [{ companyId: 2, changeRate: -7 }] },
  { playerId: 3, isTrue: true, effects: [{ companyId: 2, changeRate: 5 }] },
]

test('a bot knows its own card but reads only the direction of other rumors', () => {
  const [first, second] = readSignals(rumors, 1, held, companies)
  assert.deepEqual(first, { clue: 1, votes: 0, good: 0, rate: 0, isHeld: true })
  // 2번의 거짓말까지 호재 두 개로 믿는다.
  assert.deepEqual(second, { clue: 0, votes: 2, good: 2, rate: 0, isHeld: false })
  // 거짓말을 한 2번은 진실이 악재임을 안다.
  assert.equal(readSignals(rumors, 2, [], companies)[1].clue, -1)
})

test('personalities pick different stocks from the same rumors', () => {
  const signals = readSignals(rumors, 1, [], companies)
  const order = (name: string) => chooseOrders(name, 1000, [], companies, signals, early, () => 0)
  // 큰손은 내 카드를, 추종자는 소문이 몰린 회사를 따른다. 선동가는 두 회사에 나눈다.
  assert.deepEqual(order('큰손'), [{ companyId: 1, side: 'BUY', quantity: 10 }])
  assert.deepEqual(order('추종자'), [{ companyId: 2, side: 'BUY', quantity: 20 }])
  assert.deepEqual(order('선동가'), [
    { companyId: 2, side: 'BUY', quantity: 4 },
    { companyId: 1, side: 'BUY', quantity: 7 },
  ])
})

test('bots sell before buying, and the careful one avoids hot stocks', () => {
  const signals = readSignals(rumors, 1, [], companies)
  const owned = [{ companyId: 1, quantity: 10 }]
  assert.deepEqual(
    chooseOrders('추종자', 1000, owned, companies, signals, early, () => 0),
    [
      { companyId: 1, side: 'SELL', quantity: 10 },
      { companyId: 2, side: 'BUY', quantity: 20 },
    ],
  )
  const hot = companies.map((company) => ({ ...company, correction: { rate: 10 } }))
  const hotSignals = readSignals(rumors, 1, [], hot)
  assert.deepEqual(chooseOrders('신중파', 1000, owned, hot, hotSignals, early), [
    { companyId: 1, side: 'SELL', quantity: 10 },
  ])
})

test('every personality can invest all available cash in one positive candidate', () => {
  const signals = readSignals([], 1, [], companies)
  signals[0].clue = 1
  signals[1].clue = -1
  for (const name of ['큰손', '선동가', '추종자', '신중파']) {
    assert.deepEqual(chooseOrders(name, 1000, [], companies, signals, early), [
      { companyId: 1, side: 'BUY', quantity: 10 },
    ])
  }
})

test('weak positive signals qualify, but tie breaking cannot turn neutral into a buy', () => {
  const signals = readSignals([], 1, [], companies)
  const orders = () => chooseOrders('큰손', 1000, [], companies, signals, early, () => 0.99)
  assert.deepEqual(orders(), [])
  signals[0].rate = -1
  assert.deepEqual(orders(), [{ companyId: 1, side: 'BUY', quantity: 10 }])
})

test('bots start aggressively and adjust exposure by asset rank in rounds five and six', () => {
  const signals = readSignals(rumors, 1, [], companies)
  const shares = (round: number, rank: number) =>
    chooseOrders('큰손', 1000000, [], companies, signals, { round, rank })[0].quantity
  const byRank = (round: number) => [1, 2, 3, 4].map((rank) => shares(round, rank))
  assert.deepEqual(byRank(4), [10000, 10000, 10000, 10000])
  // 큰손의 1순위 종목은 28점이므로 후반 기본 비중은 35%다.
  assert.deepEqual(byRank(5), [2730, 3675, 3850, 4025])
  assert.deepEqual(byRank(6), [1960, 3850, 4200, 4550])
  assert.deepEqual(
    chooseOrders('큰손', 1000000, [{ companyId: 1, quantity: 10000 }], companies, signals, {
      round: 6,
      rank: 1,
    }),
    [{ companyId: 1, side: 'SELL', quantity: 8040 }],
  )
})

test('a trailing bot cannot spend beyond its assets on a strong signal', () => {
  const signals = readSignals(rumors, 1, [], companies)
  signals[1].good = signals[1].votes = 3
  assert.deepEqual(chooseOrders('추종자', 1000, [], companies, signals, { round: 6, rank: 4 }), [
    { companyId: 2, side: 'BUY', quantity: 20 },
  ])
})
