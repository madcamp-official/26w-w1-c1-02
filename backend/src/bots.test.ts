import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseOrders, readSignals, tellsTruth } from './bots.ts'

const good = [{ companyId: 1, changeRate: 18 }]
const bad = [{ companyId: 1, changeRate: -17 }]
const held = [{ companyId: 1, quantity: 10, avgPrice: 100 }]

test('each bot lies for its own reason', () => {
  // 여우: 가진 주식은 좋게, 없는 주식은 나쁘게 말한다.
  assert.equal(tellsTruth('여우', held, good), true)
  assert.equal(tellsTruth('여우', held, bad), false)
  assert.equal(tellsTruth('여우', [], good), false)
  assert.equal(tellsTruth('여우', [], bad), true)
  // 고래: 내 주식이 손해 볼 때만 거짓말한다.
  assert.equal(tellsTruth('고래', held, bad), false)
  assert.equal(tellsTruth('고래', [], good), true)
  // 불개미는 다섯 번에 한 번 거짓말하고, 거북이는 늘 진실만 말한다.
  assert.equal(
    tellsTruth('불개미', [], good, () => 0.19),
    false,
  )
  assert.equal(
    tellsTruth('불개미', [], good, () => 0.2),
    true,
  )
  assert.equal(tellsTruth('거북이', held, bad), true)
})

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
  const order = (name: string) => chooseOrders(name, 1000, [], companies, signals, () => 0)
  // 고래는 내 카드를, 불개미는 소문이 몰린 회사를 따른다. 여우는 두 회사에 나눈다.
  assert.deepEqual(order('고래'), [{ companyId: 1, side: 'BUY', quantity: 4 }])
  assert.deepEqual(order('불개미'), [{ companyId: 2, side: 'BUY', quantity: 8 }])
  assert.deepEqual(order('여우'), [
    { companyId: 2, side: 'BUY', quantity: 2 },
    { companyId: 1, side: 'BUY', quantity: 3 },
  ])
})

test('bots sell before buying, and the turtle avoids hot stocks', () => {
  const signals = readSignals(rumors, 1, [], companies)
  const owned = [{ companyId: 1, quantity: 10 }]
  assert.deepEqual(
    chooseOrders('불개미', 1000, owned, companies, signals, () => 0),
    [
      { companyId: 1, side: 'SELL', quantity: 10 },
      { companyId: 2, side: 'BUY', quantity: 8 },
    ],
  )
  const hot = companies.map((company) => ({ ...company, correction: { rate: 10 } }))
  const hotSignals = readSignals(rumors, 1, [], hot)
  assert.deepEqual(chooseOrders('거북이', 1000, owned, hot, hotSignals), [
    { companyId: 1, side: 'SELL', quantity: 10 },
  ])
})
