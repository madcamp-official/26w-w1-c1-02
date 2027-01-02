import { randomInt, randomUUID } from 'node:crypto'
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { transaction } from './db.ts'
import { ApiError } from './errors.ts'
import { phaseSeconds } from './phases.ts'
import { assignHost, authenticate, lockRoom, removeIdlePlayers } from './rooms.ts'
import { makeStory } from './story.ts'

const SEATS = 4
const START_CASH = 10_000_000
// 사람과 이름이 겹치면 건너뛰므로 자리 수만큼 준비한다.
const BOT_NAMES = ['여우', '고래', '불개미', '두더지']
// 봇의 말을 무조건 믿거나 의심할 수 없도록 가끔 거짓을 고른다.
const BOT_TRUTH_CHANCE = 0.6

// 게임 시작: 방장이 누르면 봇을 채우고 1라운드를 연다.
export async function startGame(code: string, token: string | undefined) {
  return transaction(async (connection) => {
    // 1. 방과 요청한 사람을 확인한다.
    const room = await lockRoom(connection, code)
    if (room.status !== 'PLAYING') await removeIdlePlayers(connection, room.id)
    const playerId = await authenticate(connection, room.id, token)

    // 2. 방장인지 확인하고 이미 게임 중이면 409를 던진다.
    const [people] = await connection.execute<RowDataPacket[]>(
      `SELECT id, nickname, is_host FROM players
       WHERE room_id = ? AND NOT has_left AND NOT is_bot ORDER BY id`,
      [room.id],
    )
    if (!people.find((person) => person.id === playerId)?.is_host) {
      throw new ApiError(403, '방장만 시작할 수 있어요')
    }
    if (room.status === 'PLAYING') throw new ApiError(409, '이미 게임 중이에요')

    // 3. 이전 판의 봇은 내보내고 빈자리를 새로 채운다.
    await connection.execute('UPDATE players SET has_left = TRUE WHERE room_id = ? AND is_bot', [
      room.id,
    ])
    const names = BOT_NAMES.filter((name) => people.every((person) => person.nickname !== name))
    const playerIds: number[] = people.map((person) => person.id)
    for (const name of names.slice(0, SEATS - people.length)) {
      playerIds.push(await addBot(connection, room.id, name))
    }
    await assignHost(connection, room.id)

    // 4. 게임을 만들고 참가자에게 1,000만 원씩 준다.
    const [game] = await connection.execute<ResultSetHeader>(
      `INSERT INTO games (room_id, status) VALUES (?, 'PLAYING')`,
      [room.id],
    )
    for (const id of playerIds) {
      await connection.execute(
        'INSERT INTO game_players (game_id, player_id, cash, is_ready) VALUES (?, ?, ?, FALSE)',
        [game.insertId, id, START_CASH],
      )
    }
    // 5. 사건을 저장하고 첫 라운드를 시작한다.
    await saveStory(connection, game.insertId)
    await startRound(connection, game.insertId, 1, room.round_seconds)
    await connection.execute(`UPDATE rooms SET status = 'PLAYING' WHERE id = ?`, [room.id])
    return { status: 'PLAYING' }
  })
}

// 봇 한 명을 방에 저장한다. 봇은 상태 조회를 하지 않아 last_seen_at이 NULL이다.
async function addBot(connection: PoolConnection, roomId: number, nickname: string) {
  const [bot] = await connection.execute<ResultSetHeader>(
    `INSERT INTO players
       (room_id, token, nickname, is_host, is_bot, is_connected, last_seen_at, has_left)
     VALUES (?, ?, ?, FALSE, TRUE, TRUE, NULL, FALSE)`,
    [roomId, randomUUID(), nickname],
  )
  return bot.insertId
}

// 6라운드의 사건을 시작할 때 모두 정해 둔다. 중간에 진실이 바뀌지 않게 하기 위해서
async function saveStory(connection: PoolConnection, gameId: number) {
  for (const [i, round] of makeStory().entries()) {
    await connection.execute(
      'INSERT INTO round_infos (game_id, round_no, title, explanation) VALUES (?, ?, ?, ?)',
      [gameId, i + 1, round.title, round.explanation],
    )
    for (const event of round.events) {
      const real = event.true
      const fake = event.false
      const [saved] = await connection.execute<ResultSetHeader>(
        `INSERT INTO events
           (game_id, round_no, true_title, true_subtitle, true_text, true_summary,
            false_title, false_subtitle, false_text, false_summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          gameId,
          i + 1,
          real.title,
          real.subtitle,
          real.text,
          real.summary,
          fake.title,
          fake.subtitle,
          fake.text,
          fake.summary,
        ],
      )
      for (const [k, rate] of event.rates.entries()) {
        if (rate === 0) continue
        await connection.execute(
          'INSERT INTO event_effects (event_id, company_id, change_rate) VALUES (?, ?, ?)',
          [saved.insertId, k + 1, rate],
        )
      }
    }
  }
}

// 라운드를 열고 사건 4개를 섞어 한 명에게 하나씩 나눠준다.
async function startRound(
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
