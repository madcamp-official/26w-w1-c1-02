import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { authenticate, lockRoom } from './rooms.ts'

// 120초 라운드의 단계별 시간(초). 30초 라운드는 같은 비율로 줄인다.
const PHASE_SECONDS = { SHARE: 20, CHECK: 40, TRADE: 40, RESULT: 20 }

export function phaseSeconds(phase: keyof typeof PHASE_SECONDS, roundSeconds: number) {
  return (PHASE_SECONDS[phase] * roundSeconds) / 120
}

// 소문 공유: 진실이나 거짓을 한 번만 고른다. 고르면 이 단계는 자동으로 완료된다.
export async function shareRumor(code: string, token: string | undefined, isTrue: boolean) {
  return transaction(async (connection) => {
    const { room, round, me } = await enterGame(connection, code, token)
    if (round.phase !== 'SHARE') throw new ApiError(409, '정보 공유 시간이 끝났어요')
    if (me.is_ready) throw new ApiError(409, '이미 소문을 공유했어요')

    await connection.execute(
      'UPDATE rumors SET is_true = ? WHERE round_id = ? AND game_player_id = ?',
      [isTrue, round.id, me.id],
    )
    await markReady(connection, me.id)
    await advancePhase(connection, room)
    return { isTrue, isReady: true }
  })
}

// 단계 완료: 프론트가 보고 있던 단계가 지금 단계와 같을 때만 완료로 표시한다.
export async function completePhase(code: string, token: string | undefined, phase: string) {
  return transaction(async (connection) => {
    const { room, round, me } = await enterGame(connection, code, token)
    if (round.phase !== phase) throw new ApiError(409, '이미 다음 단계로 넘어갔어요')

    await markReady(connection, me.id)
    await advancePhase(connection, room)
    return { isReady: true }
  })
}

// 게임 중에 하는 모든 행동의 공통 준비: 참가자인지 확인하고, 시간이 끝난 단계를 먼저 넘긴다.
export async function enterGame(
  connection: PoolConnection,
  code: string,
  token: string | undefined,
) {
  const room = await lockRoom(connection, code)
  const playerId = await authenticate(connection, room.id, token)
  if (room.status !== 'PLAYING') throw new ApiError(409, '게임 중이 아니에요')
  await advancePhase(connection, room)

  const round = await readRound(connection, room.id)
  const [[me]] = await connection.execute<RowDataPacket[]>(
    'SELECT id, cash, is_ready FROM game_players WHERE game_id = ? AND player_id = ?',
    [round.game_id, playerId],
  )
  return { room, round, me }
}

// 지금 진행 중인 라운드를 읽는다.
export async function readRound(connection: PoolConnection, roomId: number) {
  const [[round]] = await connection.execute<RowDataPacket[]>(
    `SELECT rounds.id, rounds.game_id, round_no, phase,
            GREATEST(0, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), phase_ends_at)) AS remaining
     FROM rounds JOIN games ON games.id = rounds.game_id
     WHERE games.room_id = ? AND games.status = 'PLAYING'
     ORDER BY round_no DESC LIMIT 1`,
    [roomId],
  )
  return round
}

async function markReady(connection: PoolConnection, gamePlayerId: number) {
  await connection.execute('UPDATE game_players SET is_ready = TRUE WHERE id = ?', [gamePlayerId])
}

// 모두 완료했거나 시간이 끝났으면 다음 단계로 넘긴다.
// 따로 도는 타이머 없이 요청이 올 때마다 확인한다. 밀린 단계가 여러 개면 한꺼번에 넘긴다.
// shortcut: 거래(TRADE)에서 멈춘다, 주가 정산을 만들 때 결과와 다음 라운드로 잇는다.
export async function advancePhase(connection: PoolConnection, room: RowDataPacket) {
  while (true) {
    const round = await readRound(connection, room.id)
    if (round.phase !== 'SHARE' && round.phase !== 'CHECK') return
    const isTimeOver = round.remaining === 0
    if (!isTimeOver && (await isSomeoneThinking(connection, round.game_id))) return

    if (round.phase === 'SHARE') {
      // 시간 안에 고르지 않은 사람은 진실을 공유한 것으로 한다.
      await connection.execute(
        'UPDATE rumors SET is_true = TRUE WHERE round_id = ? AND is_true IS NULL',
        [round.id],
      )
    }
    const next = round.phase === 'SHARE' ? 'CHECK' : 'TRADE'
    await connection.execute('UPDATE game_players SET is_ready = FALSE WHERE game_id = ?', [
      round.game_id,
    ])
    // 시간이 끝나서 넘어갈 때는 원래 끝났어야 할 시각부터 다음 단계를 잰다.
    await connection.execute(
      `UPDATE rounds
       SET phase = ?, phase_ends_at = IF(?, phase_ends_at, UTC_TIMESTAMP()) + INTERVAL ? SECOND
       WHERE id = ?`,
      [next, isTimeOver, phaseSeconds(next, room.round_seconds), round.id],
    )
  }
}

// 아직 완료하지 않은 사람이 있는지 본다. 봇, 나간 사람, 연결이 끊긴 사람은 기다리지 않는다.
async function isSomeoneThinking(connection: PoolConnection, gameId: number) {
  const [people] = await connection.execute<RowDataPacket[]>(
    `SELECT players.id
     FROM game_players JOIN players ON players.id = game_players.player_id
     WHERE game_id = ? AND NOT is_ready AND NOT is_bot AND NOT has_left AND is_connected`,
    [gameId],
  )
  return people.length > 0
}
