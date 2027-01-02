import { randomInt, randomUUID } from 'node:crypto'
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'

// 친구에게 불러줄 때 헷갈리는 0·O, 1·I는 뺀다.
const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

// 6자리 방 코드를 만든다.
export function makeRoomCode() {
  return Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')
}

// 닉네임의 앞뒤 공백을 지우고 1~10자인지 확인한다.
export function parseNickname(value: unknown) {
  const nickname = typeof value === 'string' ? value.trim() : ''
  // 이모지도 DB처럼 한 글자로 세려고 배열로 펼친다.
  const length = [...nickname].length
  if (length < 1 || length > 10) throw new ApiError(400, '닉네임은 1~10자로 입력해 주세요')
  return nickname
}

async function newRoom(
  connection: PoolConnection,
  nickname: string,
  roundSeconds: number,
  isPublic: boolean,
) {
  const code = makeRoomCode()
  const [room] = await connection.execute<ResultSetHeader>(
    "INSERT INTO rooms (code, round_seconds, status, is_public) VALUES (?, ?, 'LOBBY', ?)",
    [code, roundSeconds, isPublic],
  )
  return { code, ...(await admit(connection, room.insertId, nickname)) }
}

// 코드로 만드는 방은 항상 비밀방이다.
export function createRoom(nickname: string, roundSeconds: number) {
  return transaction((connection) => newRoom(connection, nickname, roundSeconds, false))
}

async function admit(connection: PoolConnection, roomId: number, nickname: string) {
  const token = randomUUID()
  const playerId = await addPlayer(connection, roomId, nickname, token)
  await assignHost(connection, roomId)
  return { playerId, token }
}

async function countPeople(connection: PoolConnection, roomId: number) {
  await removeIdlePlayers(connection, roomId)
  const [[row]] = await connection.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS people FROM players WHERE room_id = ? AND NOT has_left AND NOT is_bot',
    [roomId],
  )
  return Number(row.people)
}

export function joinRoom(code: string, nickname: string) {
  return transaction(async (connection) => {
    const room = await lockRoom(connection, code)
    if (room.status === 'PLAYING') throw new ApiError(409, '이미 게임 중인 방이에요')
    if ((await countPeople(connection, room.id)) >= 4) throw new ApiError(409, '방이 가득 찼어요')
    return admit(connection, room.id, nickname)
  })
}

export function quickJoin(nickname: string) {
  return transaction(async (connection) => {
    // 공개방이 하나도 없을 때도 첫 요청이 만든 방을 다음 요청이 볼 수 있게 한다.
    const [locks] = await connection.query<RowDataPacket[]>(
      'SELECT id FROM quick_match_lock WHERE id = 1 FOR UPDATE',
    )
    if (!locks.length) throw new Error('빠른 참가 초기 설정이 필요합니다')
    for (;;) {
      const [[candidate]] = await connection.query<RowDataPacket[]>(`
        SELECT r.code FROM rooms r
        WHERE r.is_public = TRUE AND r.status = 'LOBBY'
          AND (SELECT COUNT(*) FROM players p WHERE p.room_id = r.id
            AND NOT p.has_left AND NOT p.is_bot
            AND p.last_seen_at >= UTC_TIMESTAMP() - INTERVAL 2 MINUTE) BETWEEN 1 AND 3
        ORDER BY r.id LIMIT 1`)
      if (!candidate) return newRoom(connection, nickname, 120, true)

      // 코드 참가, 퇴장, 게임 시작이 먼저 처리됐을 수 있어 방을 잠근 뒤 다시 확인한다.
      const room = await lockRoom(connection, candidate.code)
      if (room.status !== 'LOBBY' || !room.is_public) continue
      const count = await countPeople(connection, room.id)
      if (count > 0 && count < 4)
        return { code: candidate.code as string, ...(await admit(connection, room.id, nickname)) }
    }
  })
}

// 나가기: 나간 것으로 표시하고 방장을 다시 정한다.
export async function leaveRoom(code: string, token: string | undefined) {
  return transaction(async (connection) => {
    const room = await lockRoom(connection, code)
    const playerId = await authenticate(connection, room.id, token)
    await connection.execute('UPDATE players SET has_left = TRUE WHERE id = ?', [playerId])
    await assignHost(connection, room.id)
    return { hasLeft: true }
  })
}

// 방 코드로 방을 찾는다.
// FOR UPDATE는 이 작업이 끝날 때까지 같은 방의 다른 요청을 기다리게 한다.
// 그래서 마지막 한 자리에 두 명이 동시에 들어올 수 없다.
export async function lockRoom(connection: PoolConnection, code: string) {
  const [rooms] = await connection.execute<RowDataPacket[]>(
    'SELECT id, status, round_seconds, is_public FROM rooms WHERE code = ? FOR UPDATE',
    [code],
  )
  if (!rooms[0]) throw new ApiError(404, '방을 찾을 수 없어요')
  return rooms[0]
}

// 토큰의 주인이 이 방에 있는지 확인하고, 그 사람의 id를 돌려준다.
export async function authenticate(
  connection: PoolConnection,
  roomId: number,
  token: string | undefined,
): Promise<number> {
  const [players] = await connection.execute<RowDataPacket[]>(
    'SELECT id, room_id, has_left FROM players WHERE token = ?',
    [token ?? ''],
  )
  const player = players[0]
  if (!player) throw new ApiError(401, '참가 정보를 확인할 수 없어요')
  if (player.room_id !== roomId) throw new ApiError(403, '이 방의 참가자가 아니에요')
  if (player.has_left) throw new ApiError(403, '이미 나간 방이에요')
  return player.id
}

// 사람 한 명을 방에 저장하고 번호를 돌려준다. 방장은 assignHost가 정한다.
async function addPlayer(
  connection: PoolConnection,
  roomId: number,
  nickname: string,
  token: string,
) {
  const [player] = await connection.execute<ResultSetHeader>(
    `INSERT INTO players
       (room_id, token, nickname, is_host, is_bot, is_connected, last_seen_at, has_left)
     VALUES (?, ?, ?, FALSE, FALSE, TRUE, UTC_TIMESTAMP(), FALSE)`,
    [roomId, token, nickname],
  )
  return player.insertId
}

// 방금 접속했다고 표시한다.
export async function markSeen(connection: PoolConnection, playerId: number) {
  await connection.execute(
    'UPDATE players SET last_seen_at = UTC_TIMESTAMP(), is_connected = TRUE WHERE id = ?',
    [playerId],
  )
}

// 방에 남은 사람 중 가장 먼저 들어온 사람이 방장이다.
export async function assignHost(connection: PoolConnection, roomId: number) {
  const [rows] = await connection.execute<RowDataPacket[]>(
    'SELECT MIN(id) AS id FROM players WHERE room_id = ? AND NOT has_left AND NOT is_bot',
    [roomId],
  )
  // <=>는 남은 사람이 없어 id가 NULL일 때도 거짓(0)으로 비교해 준다.
  await connection.execute('UPDATE players SET is_host = (id <=> ?) WHERE room_id = ?', [
    rows[0].id,
    roomId,
  ])
}

// 대기실에서 2분 동안 상태 조회가 없으면 나간 것으로 처리한다.
export async function removeIdlePlayers(connection: PoolConnection, roomId: number) {
  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE players SET has_left = TRUE
     WHERE room_id = ? AND NOT has_left AND last_seen_at < UTC_TIMESTAMP() - INTERVAL 2 MINUTE`,
    [roomId],
  )
  if (result.affectedRows > 0) await assignHost(connection, roomId)
}
