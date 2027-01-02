import type { RowDataPacket } from 'mysql2/promise'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { authenticate, lockRoom } from './rooms.ts'
import { readRound } from './rounds.ts'
import { readBreakingNews } from './breakingNews.ts'
import { readEvents } from './settlement.ts'

// 이번 판 돌아보기: 끝난 게임의 6라운드 사건, 거짓말, 가격을 한 번에 보낸다.
export async function getReview(code: string, token: string | undefined) {
  return transaction(async (connection) => {
    // 1. 방 사람인지, 게임이 끝났는지 확인한다. 게임 중에 보내면 숨겨진 사건이 새어 나간다.
    const room = await lockRoom(connection, code)
    await authenticate(connection, room.id, token)
    if (room.status !== 'FINISHED') throw new ApiError(409, '게임이 끝난 뒤에 볼 수 있어요')

    // 2. 방금 끝난 판의 라운드 설명과 가격을 읽는다.
    const { game_id: gameId } = await readRound(connection, room.id)
    const [infos] = await connection.execute<RowDataPacket[]>(
      'SELECT round_no, title, explanation FROM round_infos WHERE game_id = ? ORDER BY round_no',
      [gameId],
    )
    const [prices] = await connection.execute<RowDataPacket[]>(
      `SELECT round_no, company_id, base_price, trade_price, correction_rate
       FROM round_prices JOIN rounds ON rounds.id = round_id
       WHERE game_id = ? ORDER BY company_id`,
      [gameId],
    )

    // 3. 라운드마다 사건과 가격을 묶는다.
    const rounds = []
    for (const info of infos) {
      rounds.push({
        round: info.round_no,
        title: info.title,
        explanation: info.explanation,
        breakingNews: await readBreakingNews(connection, gameId, info.round_no),
        events: await readEvents(connection, gameId, info.round_no),
        prices: prices
          .filter((price) => price.round_no === info.round_no)
          .map((price) => ({
            companyId: price.company_id,
            basePrice: price.base_price,
            price: price.trade_price,
            correctionRate: price.correction_rate,
          })),
      })
    }
    return { rounds }
  })
}
