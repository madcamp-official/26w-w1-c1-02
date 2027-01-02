import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { tradeBots } from './bots.ts'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { authenticate, lockRoom, markSeen } from './rooms.ts'
import { phaseSeconds, readRound, startRound } from './rounds.ts'
import { finishGame, LAST_ROUND, settleRound } from './settlement.ts'

const NEXT_PHASE = { SHARE: 'CHECK', CHECK: 'TRADE', TRADE: 'RESULT' } as const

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
  // 끊긴 줄 알았던 사람이 행동하면 다시 연결된 것이다.
  await markSeen(connection, playerId)
  if (room.status === 'PLAYING') await advancePhase(connection, room)
  if (room.status !== 'PLAYING') throw new ApiError(409, '게임 중이 아니에요')

  const round = await readRound(connection, room.id)
  const [[me]] = await connection.execute<RowDataPacket[]>(
    'SELECT id, cash, is_ready FROM game_players WHERE game_id = ? AND player_id = ?',
    [round.game_id, playerId],
  )
  return { room, round, me }
}

async function markReady(connection: PoolConnection, gamePlayerId: number) {
  await connection.execute('UPDATE game_players SET is_ready = TRUE WHERE id = ?', [gamePlayerId])
}

// 모두 완료했거나 시간이 끝났으면 다음 단계로 넘긴다.
// 따로 도는 타이머 없이 요청이 올 때마다 확인한다. 밀린 단계가 여러 개면 한꺼번에 넘긴다.
export async function advancePhase(connection: PoolConnection, room: RowDataPacket) {
  while (true) {
    // 1. 아직 기다려야 하면 그대로 둔다.
    const round = await readRound(connection, room.id)
    const isTimeOver = round.remaining === 0
    if (!isTimeOver && (await isSomeoneThinking(connection, round.game_id))) return
    await connection.execute('UPDATE game_players SET is_ready = FALSE WHERE game_id = ?', [
      round.game_id,
    ])

    // 2. 결과까지 봤으면 게임을 끝내거나 다음 라운드를 연다.
    if (round.phase === 'RESULT') {
      if (round.round_no === LAST_ROUND) {
        await finishGame(connection, round.game_id, room.id)
        room.status = 'FINISHED' // 이 함수를 부른 쪽도 게임이 끝난 것을 알게 한다.
        return
      }
      await startRound(connection, round.game_id, round.round_no + 1, room.round_seconds)
      continue
    }

    // 3. 지금 단계를 마무리한다.
    if (round.phase === 'SHARE') {
      // 시간 안에 고르지 않은 사람은 진실을 공유한 것으로 한다.
      await connection.execute(
        'UPDATE rumors SET is_true = TRUE WHERE round_id = ? AND is_true IS NULL',
        [round.id],
      )
    }
    // 소문이 모두 공개됐으니 봇은 거래 시간이 열리자마자 주문한다.
    if (round.phase === 'CHECK') {
      await connection.execute('DELETE FROM round_chat WHERE round_id = ?', [round.id])
      await tradeBots(connection, round)
    }
    if (round.phase === 'TRADE') await settleRound(connection, round)

    // 4. 같은 라운드의 다음 단계로 바꾼다.
    // 시간이 끝나서 넘어갈 때는 원래 끝났어야 할 시각부터 다음 단계를 잰다.
    const next = NEXT_PHASE[round.phase as keyof typeof NEXT_PHASE]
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
