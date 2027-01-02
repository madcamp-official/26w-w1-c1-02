import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { composeMessage } from './chatWords.ts'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { enterGame } from './phases.ts'
import { COMPANIES } from './story.ts'

export async function sendChat(
  code: string,
  token: string | undefined,
  roundNo: unknown,
  words: unknown,
) {
  return transaction(async (connection) => {
    const { round, me } = await enterGame(connection, code, token)
    if (round.phase !== 'CHECK' || round.round_no !== roundNo || !me || me.is_ready)
      throw new ApiError(409, '지금은 채팅할 수 없어요')
    const [players] = await connection.execute<RowDataPacket[]>(
      'SELECT nickname FROM players JOIN game_players ON players.id = player_id WHERE game_id = ?',
      [round.game_id],
    )
    const message = composeMessage(
      words,
      COMPANIES,
      players.map((p) => p.nickname),
    )
    if (!message) throw new ApiError(400, '목록에 있는 단어를 골라 주세요')
    // enterGame에서 같은 방을 잠그므로 동시에 요청해도 직전 전송을 확인할 수 있다.
    const [recent] = await connection.execute<RowDataPacket[]>(
      `SELECT 1 FROM round_chat WHERE round_id = ? AND game_player_id = ?
       AND sent_at > CURRENT_TIMESTAMP(3) - INTERVAL 1 SECOND LIMIT 1`,
      [round.id, me.id],
    )
    if (recent.length) throw new ApiError(429, '잠시 후 다시 보내 주세요')
    await connection.execute(
      'INSERT INTO round_chat (round_id, game_player_id, message) VALUES (?, ?, ?)',
      [round.id, me.id, message],
    )
    return { sent: true }
  })
}

export async function readChat(connection: PoolConnection, roundId: number) {
  const [rows] = await connection.execute<RowDataPacket[]>(
    `SELECT c.id, g.player_id AS playerId, c.message AS text
     FROM round_chat c JOIN game_players g ON g.id = c.game_player_id
     WHERE c.round_id = ? ORDER BY c.id`,
    [roundId],
  )
  return rows
}
