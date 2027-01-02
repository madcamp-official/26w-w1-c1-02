import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import type { Correction } from './correction.ts'

// 회사마다 시작가부터 지금까지의 가격 기록을 읽는다.
export async function readCompanies(connection: PoolConnection, gameId: number) {
  const [companies] = await connection.execute<RowDataPacket[]>(
    'SELECT id, name, start_price FROM companies ORDER BY id',
  )
  const [prices] = await connection.execute<RowDataPacket[]>(
    `SELECT round_no, company_id, base_price, trade_price, correction_rate, streak
     FROM round_prices JOIN rounds ON rounds.id = round_id
     WHERE game_id = ? ORDER BY round_no`,
    [gameId],
  )
  return companies.map((company) => {
    const mine = prices.filter((price) => price.company_id === company.id)
    const last = mine.at(-1)
    const history: { round: number; price: number }[] = [
      { round: 0, price: company.start_price },
      ...mine.map((price) => ({ round: price.round_no, price: price.trade_price })),
    ]
    return {
      id: company.id as number,
      name: company.name as string,
      price: history[history.length - 1].price, // 지금 사고파는 가격
      basePrice: (last?.base_price ?? company.start_price) as number,
      correction: { rate: last?.correction_rate ?? 0, streak: last?.streak ?? 0 } as Correction,
      history,
    }
  })
}
