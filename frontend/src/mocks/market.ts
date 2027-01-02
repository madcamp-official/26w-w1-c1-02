import { HttpResponse } from 'msw'
import type { Company, Portfolio, Order, Fill } from '../game/market'

// Provisional six-day series for the mock server only.
function stock(companyId: number, name: string, mood: Company['mood'], prices: number[]): Company {
  return {
    companyId,
    name,
    mood,
    price: prices[prices.length - 1],
    changeAmount: null,
    changeRate: null,
    history: prices.map((price, i) => ({ round: i - prices.length + 1, price })),
  }
}
export const companies = [
  stock(1, '한빛드론', null, [48000, 47500, 50100, 52300, 51100, 52000, 54000]),
  stock(2, '태산드론', 'COLD', [36300, 35500, 36000, 34100, 34900, 33800, 32000]),
  stock(3, '온누리제약', 'HOT', [72500, 70100, 71100, 73000, 70800, 74800, 76000]),
  stock(4, '하늘배송', null, [20200, 20900, 19600, 21400, 22000, 21600, 21800]),
]
export function initialPortfolio(): Portfolio {
  return { cash: 10000000, tradeCount: 0, holdings: [] }
}
export function execute(account: Portfolio, body: Partial<Order>, stocks: Company[]) {
  const { companyId, side, quantity } = body
  if (
    !quantity ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    (side !== 'BUY' && side !== 'SELL')
  )
    return HttpResponse.json({ message: '주문 수량과 매매 구분을 확인해 주세요.' }, { status: 400 })
  const company = stocks.find((c) => c.companyId === companyId)
  if (!company) return HttpResponse.json({ message: '종목을 찾을 수 없어요.' }, { status: 404 })
  const old = account.holdings.find((h) => h.companyId === companyId)
  const held = old?.quantity ?? 0
  const cost = quantity * company.price
  if (side === 'BUY' && cost > account.cash)
    return HttpResponse.json({ message: '현금이 부족해요.' }, { status: 409 })
  if (side === 'SELL' && quantity > held)
    return HttpResponse.json({ message: '보유 수량을 초과했어요.' }, { status: 409 })
  const next = held + (side === 'BUY' ? quantity : -quantity)
  const average = old?.avgPrice ?? 0
  const holding = {
    companyId: company.companyId,
    quantity: next,
    avgPrice: side === 'BUY' ? (average * held + cost) / next : next ? average : 0,
  }
  account.cash += side === 'BUY' ? -cost : cost
  account.tradeCount++
  account.holdings = account.holdings.filter((h) => h.companyId !== companyId)
  if (next) account.holdings.push(holding)
  return HttpResponse.json(
    { holding, tradeCount: account.tradeCount, cash: account.cash } satisfies Fill,
    { status: 201 },
  )
}
