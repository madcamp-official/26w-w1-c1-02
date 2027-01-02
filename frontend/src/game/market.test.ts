import { expect, it } from 'vitest'
import { applyFill, orderSize, quote, type Company } from './market'
const company: Company = {
  companyId: 1,
  name: '한빛드론',
  price: 54000,
  changeAmount: null,
  changeRate: null,
  mood: null,
  history: [{ round: 0, price: 54000 }],
}
it('시작가만 있는 차트에 가격과 등락률을 만들어 넣지 않는다', () => {
  expect(quote(company)).toEqual({ points: company.history, amount: null, rate: null })
})
it('직전가에서 변화율을 계산하되 서버의 0을 유지한다', () => {
  const next = { ...company, price: 59400 }
  expect(quote(next)).toMatchObject({ amount: 5400, rate: 10 })
  expect(quote({ ...next, changeRate: 0 }).rate).toBe(0)
})
it('정수 수량만 허용한다', () => {
  for (const value of ['', '0', '-1', '+2', '1.5', '1e2', '9007199254740992'])
    expect(orderSize(value)).toBe(0)
  expect(orderSize('10')).toBe(10)
})
it('전량 매도 후 다른 종목을 보존한다', () => {
  const account = {
    cash: 0,
    tradeCount: 2,
    holdings: [
      { companyId: 1, quantity: 1, avgPrice: 54000 },
      { companyId: 2, quantity: 4, avgPrice: 32000 },
    ],
  }
  const result = applyFill(account, {
    cash: 54000,
    tradeCount: 3,
    holding: { companyId: 1, quantity: 0, avgPrice: 0 },
  })
  expect(result.holdings).toEqual([account.holdings[1]])
  expect(account.holdings).toHaveLength(2)
})
