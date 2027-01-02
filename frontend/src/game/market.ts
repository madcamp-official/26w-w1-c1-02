export type Holding = { companyId: number; quantity: number; avgPrice: number }
export type Portfolio = { cash: number; tradeCount: number; holdings: Holding[] }
export type Order = { companyId: number; side: 'BUY' | 'SELL'; quantity: number }
export type Fill = Pick<Portfolio, 'cash' | 'tradeCount'> & { holding: Holding }
export type PricePoint = { round: number; price: number }
export type Company = {
  companyId: number
  name: string
  price: number
  mood: 'HOT' | 'COLD' | null
  changeAmount: number | null
  changeRate: number | null
  history: PricePoint[]
}
export const won = (value: number) => value.toLocaleString('ko-KR') + '원'
export const signed = (n: number) => (n > 0 ? '+' : '') + won(n)

export function quote(company: Company) {
  const points = [...company.history].sort((a, b) => a.round - b.round)
  const last = points.at(-1)
  if (!last || last.price !== company.price)
    points.push({ price: company.price, round: last ? last.round + 1 : 0 })
  const previous = points.at(-2)?.price
  const amount = company.changeAmount ?? (previous === undefined ? null : company.price - previous)
  const basis = previous ?? (amount === null ? 0 : company.price - amount)
  const rate = company.changeRate ?? (amount !== null && basis > 0 ? (amount / basis) * 100 : null)
  return { points, amount, rate }
}
export function orderSize(input: string) {
  const n = Number(input)
  return /^\d+$/.test(input) && Number.isSafeInteger(n) && n > 0 ? n : 0
}
export function applyFill(portfolio: Portfolio, fill: Fill): Portfolio {
  const holdings = portfolio.holdings.filter((h) => h.companyId !== fill.holding.companyId)
  if (fill.holding.quantity > 0) holdings.push(fill.holding)
  return { cash: fill.cash, tradeCount: fill.tradeCount, holdings }
}
