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

// 게임 시작 전 6일의 가격(6일 전 → 1일 전). 키는 서버의 companyId다.
// 사건은 게임마다 새로 뽑히므로 모든 판이 같은 값을 쓰고, 결과를 암시하지 않는다.
const beforeStart: Record<number, number[]> = {
  1: [48000, 47500, 50100, 52300, 51100, 52000], // 한빛드론: 앞서가는 드론 회사
  2: [36300, 35500, 36000, 34100, 34900, 33800], // 태산드론: 뒤쫓는 경쟁사
  3: [72500, 70100, 71100, 73000, 70800, 74800], // 온누리제약: 신약 기대감
  4: [20200, 20900, 19600, 21400, 22000, 21600], // 하늘배송: 드론 배송 기대감
}

export function quote(company: Company) {
  const points = [...company.history].sort((a, b) => a.round - b.round)
  if (points[0]?.round === 0) {
    const past = beforeStart[company.companyId] ?? []
    points.unshift(...past.map((price, i) => ({ round: i - past.length, price })))
  }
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
