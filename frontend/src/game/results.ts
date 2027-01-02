export type Effect = { companyId: number; changeRate: number }
export type GameEvent = { playerId: number; isTrue: boolean; trueText: string; effects: Effect[] }
export type Profit = { playerId: number; profit: number }
export type BreakingNews = Effect & { text: string }
export type Result = { breakingNews?: BreakingNews | null; events: GameEvent[]; profits: Profit[] }
export type Rank = { playerId: number; rank: number; totalAsset: number; profitRate: number }
export type ReviewRound = {
  breakingNews?: BreakingNews | null
  round: number
  title: string
  explanation: string
  events: (GameEvent & { falseText: string })[]
  prices: { companyId: number; basePrice: number; price: number; correctionRate: number }[]
}
export type Review = { rounds: ReviewRound[] }
export function spotlight(profits: Profit[]) {
  const [first, second] = [...profits].sort((a, b) => Math.abs(b.profit) - Math.abs(a.profit))
  if (!first?.profit || (second && Math.abs(first.profit) === Math.abs(second.profit))) return null
  return first
}
export const percent = (value: number, digits = 1) =>
  (value > 0 ? '+' : '') + value.toFixed(digits) + '%'
