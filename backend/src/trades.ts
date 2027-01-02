import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { placeOrder, type Order } from './orders.ts'
import { enterGame } from './phases.ts'

// 매수·매도: 지금 거래할 수 있는지 확인하고 주문을 처리한다.
export async function trade(code: string, token: string | undefined, order: Order) {
  return transaction(async (connection) => {
    const { round, me } = await enterGame(connection, code, token)
    if (round.phase !== 'TRADE') throw new ApiError(409, '지금은 거래 시간이 아니에요')
    if (me.is_ready) throw new ApiError(409, '이미 거래를 종료했어요')
    return placeOrder(connection, round, { id: me.id, cash: me.cash }, order)
  })
}
