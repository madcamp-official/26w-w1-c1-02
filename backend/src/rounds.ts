import { randomInt } from 'node:crypto'
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'

// 봇의 말을 무조건 믿거나 의심할 수 없도록 가끔 거짓을 고른다.
const BOT_TRUTH_CHANCE = 0.6

// 120초 라운드의 단계별 시간(초). 30초 라운드는 같은 비율로 줄인다.
const PHASE_SECONDS = { SHARE: 20, CHECK: 40, TRADE: 40, RESULT: 20 }

export function phaseSeconds(phase: keyof typeof PHASE_SECONDS, roundSeconds: number) {
  return (PHASE_SECONDS[phase] * roundSeconds) / 120
}

// 라운드를 열고 사건 4개를 섞어 한 명에게 하나씩 나눠준다.
export async function startRound(
  connection: PoolConnection,
  gameId: number,
  roundNo: number,
  roundSeconds: number,
) {
  const [round] = await connection.execute<ResultSetHeader>(
    `INSERT INTO rounds (game_id, round_no, phase, phase_ends_at)
     VALUES (?, ?, 'SHARE', UTC_TIMESTAMP() + INTERVAL ? SECOND)`,
    [gameId, roundNo, phaseSeconds('SHARE', roundSeconds)],
  )
  const [players] = await connection.execute<RowDataPacket[]>(
    `SELECT game_players.id, is_bot
     FROM game_players JOIN players ON players.id = player_id WHERE game_id = ?`,
    [gameId],
  )
  const [events] = await connection.execute<RowDataPacket[]>(
    'SELECT id FROM events WHERE game_id = ? AND round_no = ?',
    [gameId, roundNo],
  )
  for (const player of players) {
    const [event] = events.splice(randomInt(events.length), 1)
    // 봇은 바로 고르고, 사람은 고를 때까지 NULL로 둔다.
    const isTrue = player.is_bot ? Math.random() < BOT_TRUTH_CHANCE : null
    await connection.execute(
      'INSERT INTO rumors (round_id, event_id, game_player_id, is_true) VALUES (?, ?, ?, ?)',
      [round.insertId, event.id, player.id, isTrue],
    )
  }
}

// 방에서 가장 최근 라운드를 읽는다. 게임이 끝난 뒤에는 마지막 라운드다.
export async function readRound(connection: PoolConnection, roomId: number) {
  const [[round]] = await connection.execute<RowDataPacket[]>(
    `SELECT rounds.id, rounds.game_id, round_no, phase,
            GREATEST(0, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), phase_ends_at)) AS remaining
     FROM rounds JOIN games ON games.id = rounds.game_id
     WHERE games.room_id = ?
     ORDER BY rounds.id DESC LIMIT 1`,
    [roomId],
  )
  return round
}
