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

// 방 만들기: 방을 저장하고, 만든 사람을 방장으로 넣는다.
export async function createRoom(nickname: string, roundSeconds: number) {
  // 코드가 겹치면 500으로 끝남, 방이 많아지면 재시도를 넣는다.
  const code = makeRoomCode()
  const token = randomUUID()
  // 방과 방장은 둘 다 저장되거나, 둘 다 저장되지 않아야 한다.
  return transaction(async (connection) => {
    const [room] = await connection.execute<ResultSetHeader>(
      `INSERT INTO rooms (code, round_seconds, status) VALUES (?, ?, 'LOBBY')`,
      [code, roundSeconds],
    )
    const playerId = await addPlayer(connection, room.insertId, nickname, token)
    await assignHost(connection, room.insertId)
    return { code, playerId, token }
  })
}

// 방 참가: 게임 중이거나 4명이 찼으면 막고, 아니면 참가자로 넣는다.
export async function joinRoom(code: string, nickname: string) {
  const token = randomUUID()
  return transaction(async (connection) => {
    const room = await lockRoom(connection, code)
    if (room.status === 'PLAYING') throw new ApiError(409, '이미 게임 중인 방이에요')
    await removeIdlePlayers(connection, room.id)

    const [players] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM players WHERE room_id = ? AND NOT has_left AND NOT is_bot',
      [room.id],
    )
    if (players.length >= 4) throw new ApiError(409, '방이 가득 찼어요')

    const playerId = await addPlayer(connection, room.id, nickname, token)
    await assignHost(connection, room.id)
    return { playerId, token }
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
    'SELECT id, status, round_seconds FROM rooms WHERE code = ? FOR UPDATE',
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
