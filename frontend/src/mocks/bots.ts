import { quote, type Company, type Order, type Portfolio } from '../game/market'
import type { Rumor } from '../game/room'

export const botNames = ['여우', '고래', '불개미', '거북이', '상어', '부엉이'] as const
const strategies = {
  여우: { lie: 0.65, own: 80, rumor: 30, trust: 1.6, hot: -20, cold: 20, trend: 8, limit: 0.9 },
  고래: { lie: 0.4, own: 100, rumor: 22, trust: 1, hot: -12, cold: 20, trend: 6, limit: 0.95 },
  불개미: { lie: 0.25, own: 80, rumor: 35, trust: 0.6, hot: 16, cold: -16, trend: 24, limit: 0.9 },
  거북이: { lie: 0.1, own: 90, rumor: 18, trust: 1, hot: -25, cold: 12, trend: 4, limit: 0.65 },
  상어: { lie: 0.55, own: 85, rumor: 20, trust: 0.8, hot: -35, cold: 38, trend: -14, limit: 0.9 },
  부엉이: { lie: 0.2, own: 75, rumor: 48, trust: 2, hot: -10, cold: 10, trend: 0, limit: 0.85 },
}
export type Bot = (typeof botNames)[number]
export function pickBots(players: string[], random = Math.random) {
  const available = botNames.filter((name) => !players.includes(name))
  const selected: Bot[] = []
  while (players.length + selected.length < 4) {
    const index = Math.floor(random() * available.length)
    selected.push(available.splice(index, 1)[0])
  }
  return selected
}

export function sharesTruth(bot: Bot, random = Math.random) {
  return random() >= strategies[bot].lie
}

// Interpret only the visible wording. The first four stories involve multiple companies.
const positive = new Set(
  '인증 통과|추가 발주|조기 납품|노선 확대|운항 재개|대체 수주|검체 보존|비용 절감|수출 개시|계약 연장|승인 획득|물량 증가|항로 개통|내륙 투입|공급 정상|비용 하락|공급 확정|입찰 성공|판매 승인|독점 계약'.split(
    '|',
  ),
)
const negative = new Set(
  '인증 보류|주문 취소|납품 지연|노선 축소|운항 중지|수주 실패|검체 손실|비용 증가|수출 중단|계약 해지|승인 반려|물량 감소|항로 폐쇄|투입 취소|공급 지연|비용 급등|공급 불발|입찰 탈락|판매 보류|계약 결렬'.split(
    '|',
  ),
)

export function sentiment(text: string, company: string) {
  const plain = text.replaceAll('**', '')
  if (!plain.includes(company)) return 0
  if (plain.includes('신약 시험에 참여')) return plain.includes('늘었다') ? 1 : -1
  if (plain.includes('공동 정비 예산')) return plain.includes('유지') ? 1 : -1
  if (plain.includes('제어기 독점 계약') || plain.includes('시험기용 제어기')) {
    const winner =
      plain.includes('대신 한빛드론') || plain.includes('전량을 출고') ? '한빛드론' : '태산드론'
    return company === '하늘배송' ? 0 : company === winner ? 1 : -1
  }
  const title = text.split('**')[1]
  return positive.has(title) ? 1 : negative.has(title) ? -1 : 0
}

type Decision = {
  bot: Bot
  round: number
  rank: number
  account: Portfolio
  stocks: Company[]
  clue: string
  rumors: Pick<Rumor, 'text' | 'playerId'>[]
  history: { playerId: number; isTrue: boolean }[]
}

export function planOrders(view: Decision, random = Math.random): Order[] {
  const { bot, account, stocks, clue, rumors, history, round, rank } = view
  const style = strategies[bot]
  const sources = rumors.map(({ playerId, text }) => {
    const past = history.filter((e) => e.playerId === playerId)
    const balance = past.reduce((sum, e) => sum + (e.isTrue ? 1 : -1), 0)
    // A short history is weak evidence. Frequent liars can become a contrary signal.
    const weight = Math.min(1.4, 0.65 + (style.trust * balance) / (past.length + 1))
    return { text, weight }
  })
  const scored = stocks
    .map((stock) => {
      const own = sentiment(clue, stock.name)
      const news = sources.reduce((sum, s) => sum + s.weight * sentiment(s.text, stock.name), 0)
      const trend = Math.sign(quote(stock).rate ?? 0)
      // In the last round premiums and discounts expire, even for momentum traders.
      const valuation =
        stock.mood === 'HOT'
          ? round === 6
            ? -25
            : style.hot
          : stock.mood === 'COLD'
            ? round === 6
              ? 25
              : style.cold
            : 0
      const score =
        own * style.own +
        news * style.rumor +
        valuation +
        trend * style.trend +
        (random() - 0.5) * 10
      const held = account.holdings.find((h) => h.companyId === stock.companyId)?.quantity ?? 0
      return { stock, held, score: own < 0 ? 0 : score }
    })
    .sort((a, b) => b.score - a.score)
  const assets = scored.reduce((sum, { held, stock }) => sum + held * stock.price, account.cash)
  const late = Math.max(0, round - 4)
  const risk = 1 + late * (rank === 1 ? -0.22 : (rank - 1) * 0.05)
  const limit = style.limit * Math.min(1, risk)
  let remaining = limit
  const orders: Order[] = []
  for (const { stock, held, score } of scored) {
    const target =
      score >= 70 ? style.limit : score >= 45 ? 0.6 : score >= 18 ? 0.35 : score >= 8 ? 0.1 : 0
    const fraction = Math.min(remaining, target * risk, bot === '거북이' ? 0.3 : 1)
    remaining -= fraction
    const delta = Math.floor((assets * fraction) / stock.price) - held
    if (delta)
      orders.push({
        companyId: stock.companyId,
        quantity: Math.abs(delta),
        side: delta > 0 ? 'BUY' : 'SELL',
      })
    if (bot === '고래' && fraction > 0) remaining = 0
  }
  return [...orders.filter((o) => o.side === 'SELL'), ...orders.filter((o) => o.side === 'BUY')]
}
