import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { enterGame } from './phases.ts'

export type Order = { companyId: number; side: 'BUY' | 'SELL'; quantity: number }

// 매수·매도: 지금 가격으로 바로 사고판다. 가격은 프론트가 보내지 않고 서버가 정한다.
export async function trade(code: string, token: string | undefined, order: Order) {
  const { companyId, side, quantity } = order
  return transaction(async (connection) => {
    // 1. 지금 거래할 수 있는지 확인한다.
    const { round, me } = await enterGame(connection, code, token)
    if (round.phase !== 'TRADE') throw new ApiError(409, '지금은 거래 시간이 아니에요')
    if (me.is_ready) throw new ApiError(409, '이미 거래를 종료했어요')

    // 2. 회사의 가격과 내가 가진 주식을 읽는다.
    // shortcut: 늘 시작가로 거래한다, 주가 정산을 만들 때 직전 라운드의 거래가로 바꾼다.
    const [[company]] = await connection.execute<RowDataPacket[]>(
      'SELECT start_price AS price FROM companies WHERE id = ?',
      [companyId],
    )
    if (!company) throw new ApiError(404, '회사를 찾을 수 없어요')
    const holdings = await readHoldings(connection, me.id)
    const held = holdings.find((holding) => holding.companyId === companyId)
    const heldQuantity = held?.quantity ?? 0
    const heldPrice = held?.avgPrice ?? 0

    // 3. 현금이나 주식이 충분한지 확인하고, 거래 뒤의 값을 계산한다.
    const amount = company.price * quantity
    let cash = me.cash
    let holding = { companyId, quantity: 0, avgPrice: 0 }
    if (side === 'BUY') {
      if (amount > cash) throw new ApiError(409, '현금이 부족해요')
      cash -= amount
      const total = heldQuantity + quantity
      const avgPrice = Math.round((heldPrice * heldQuantity + amount) / total)
      holding = { companyId, quantity: total, avgPrice }
    } else {
      if (quantity > heldQuantity) throw new ApiError(409, '보유한 주식이 부족해요')
      cash += amount
      const left = heldQuantity - quantity
      // 일부만 팔면 평단가는 그대로이고, 모두 팔면 0이 된다.
      if (left > 0) holding = { companyId, quantity: left, avgPrice: heldPrice }
    }

    // 4. 현금, 보유 주식, 거래 기록을 저장한다.
    await connection.execute('UPDATE game_players SET cash = ? WHERE id = ?', [cash, me.id])
    await saveHolding(connection, me.id, holding)
    await connection.execute(
      `INSERT INTO trades (round_id, game_player_id, company_id, side, quantity, price)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [round.id, me.id, companyId, side, quantity, company.price],
    )
    return { cash, tradeCount: await countTrades(connection, round.id, me.id), holding }
  })
}

// 한 사람이 가진 주식을 모두 읽는다.
export async function readHoldings(connection: PoolConnection, gamePlayerId: number) {
  const [holdings] = await connection.execute<RowDataPacket[]>(
    `SELECT company_id AS companyId, quantity, avg_price AS avgPrice
     FROM holdings WHERE game_player_id = ? ORDER BY company_id`,
    [gamePlayerId],
  )
  return holdings
}

// 한 사람이 이번 라운드에 거래한 횟수를 센다.
export async function countTrades(
  connection: PoolConnection,
  roundId: number,
  gamePlayerId: number,
): Promise<number> {
  const [[trades]] = await connection.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM trades WHERE round_id = ? AND game_player_id = ?',
    [roundId, gamePlayerId],
  )
  return trades.count
}

// 보유 주식을 새 값으로 바꾼다. 모두 팔아 0주가 되면 지운다.
async function saveHolding(
  connection: PoolConnection,
  gamePlayerId: number,
  holding: { companyId: number; quantity: number; avgPrice: number },
) {
  await connection.execute('DELETE FROM holdings WHERE game_player_id = ? AND company_id = ?', [
    gamePlayerId,
    holding.companyId,
  ])
  if (holding.quantity === 0) return
  await connection.execute(
    'INSERT INTO holdings (game_player_id, company_id, quantity, avg_price) VALUES (?, ?, ?, ?)',
    [gamePlayerId, holding.companyId, holding.quantity, holding.avgPrice],
  )
}
