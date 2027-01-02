import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { transaction } from './db.ts'
import { advancePhase, readRound } from './phases.ts'
import { authenticate, lockRoom, removeIdlePlayers } from './rooms.ts'
import { countTrades, readHoldings } from './trades.ts'

// 상태 조회: 프론트가 1초마다 불러서 화면에 보여줄 내용을 받는다.
export async function getState(code: string, token: string | undefined) {
  return transaction(async (connection) => {
    const room = await lockRoom(connection, code)
    const isPlaying = room.status === 'PLAYING'
    if (!isPlaying) await removeIdlePlayers(connection, room.id)
    const playerId = await authenticate(connection, room.id, token)
    await connection.execute(
      'UPDATE players SET last_seen_at = UTC_TIMESTAMP(), is_connected = TRUE WHERE id = ?',
      [playerId],
    )
    if (isPlaying) {
      await markDisconnected(connection, room.id)
      await advancePhase(connection, room)
    }

    const game = isPlaying ? await readGame(connection, room.id, playerId) : undefined
    // 게임 중에 나간 사람도 이번 판 참가자이므로 목록에 남긴다.
    const [players] = await connection.execute<RowDataPacket[]>(
      `SELECT id, nickname, is_host, is_bot, is_connected, has_left
       FROM players
       WHERE room_id = ?
         AND (NOT has_left OR id IN (SELECT player_id FROM game_players WHERE game_id = ?))
       ORDER BY id`,
      [room.id, game?.id ?? 0],
    )
    return {
      status: room.status,
      roundSeconds: room.round_seconds,
      round: null,
      phase: null,
      remainingSeconds: null,
      readyCount: 0,
      // MySQL은 참·거짓을 1·0으로 주므로 true·false로 바꾼다.
      players: players.map((player) => ({
        playerId: player.id,
        nickname: player.nickname,
        isHost: Boolean(player.is_host),
        isBot: Boolean(player.is_bot),
        isConnected: Boolean(player.is_connected),
        hasLeft: Boolean(player.has_left),
      })),
      me: null,
      myClue: null,
      companies: [],
      rumors: [],
      result: null,
      ranking: null,
      // 게임 중이면 위의 빈 값을 실제 게임 정보로 덮어쓴다.
      ...game?.state,
    }
  })
}

// 게임 중에는 10초 동안 상태 조회가 없으면 연결이 끊긴 것으로 표시한다. 자리는 남긴다.
async function markDisconnected(connection: PoolConnection, roomId: number) {
  await connection.execute(
    `UPDATE players SET is_connected = FALSE
     WHERE room_id = ? AND last_seen_at < UTC_TIMESTAMP() - INTERVAL 10 SECOND`,
    [roomId],
  )
}

// 게임 중에만 필요한 정보(라운드, 내 카드, 회사 가격)를 읽는다.
// shortcut: 가격은 늘 시작가이고 결과는 비어 있다, 주가 정산을 만들 때 채운다.
async function readGame(connection: PoolConnection, roomId: number, playerId: number) {
  const round = await readRound(connection, roomId)
  // 봇과 연결이 끊긴 사람은 완료로 세고, 나간 사람은 세지 않는다.
  const [[ready]] = await connection.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS count
     FROM game_players JOIN players ON players.id = game_players.player_id
     WHERE game_id = ? AND NOT has_left AND (is_ready OR is_bot OR NOT is_connected)`,
    [round.game_id],
  )
  // 남의 현금과 카드가 섞이지 않도록 내 것만 읽는다.
  const [[mine]] = await connection.execute<RowDataPacket[]>(
    `SELECT game_players.id AS game_player_id, cash, is_ready, is_true, events.*
     FROM game_players
     JOIN rumors ON rumors.game_player_id = game_players.id AND rumors.round_id = ?
     JOIN events ON events.id = rumors.event_id
     WHERE player_id = ? AND game_players.game_id = ?`,
    [round.id, playerId, round.game_id],
  )
  // 소문은 공유 시간이 끝난 뒤에만 보낸다. 진실인지 거짓인지는 알려주지 않는다.
  const [rumors] = await connection.execute<RowDataPacket[]>(
    `SELECT player_id,
            IF(is_true, true_text, false_text) AS text,
            IF(is_true, true_summary, false_summary) AS summary
     FROM rumors
     JOIN events ON events.id = rumors.event_id
     JOIN game_players ON game_players.id = rumors.game_player_id
     WHERE round_id = ? ORDER BY player_id`,
    [round.id],
  )
  const [companies] = await connection.execute<RowDataPacket[]>(
    'SELECT id, name, start_price FROM companies ORDER BY id',
  )
  const holdings = await readHoldings(connection, mine.game_player_id)
  // 총자산은 현금에 가진 주식의 지금 가격을 더한 값이다.
  const stockValue = holdings.reduce((sum, holding) => {
    const company = companies.find((company) => company.id === holding.companyId)
    return sum + holding.quantity * company?.start_price
  }, 0)
  return {
    id: round.game_id as number,
    state: {
      round: round.round_no,
      phase: round.phase,
      remainingSeconds: round.remaining,
      readyCount: ready.count,
      me: {
        playerId,
        isReady: Boolean(mine.is_ready),
        cash: mine.cash,
        totalAsset: mine.cash + stockValue,
        tradeCount: await countTrades(connection, round.id, mine.game_player_id),
        holdings,
      },
      myClue: {
        sharedIsTrue: mine.is_true === null ? null : Boolean(mine.is_true),
        true: {
          title: mine.true_title,
          subtitle: mine.true_subtitle,
          text: mine.true_text,
        },
        false: {
          title: mine.false_title,
          subtitle: mine.false_subtitle,
          text: mine.false_text,
        },
      },
      companies: companies.map((company) => ({
        companyId: company.id,
        name: company.name,
        price: company.start_price,
        changeAmount: null,
        changeRate: null,
        mood: null,
        history: [{ round: 0, price: company.start_price }],
      })),
      rumors:
        round.phase === 'SHARE'
          ? []
          : rumors.map((rumor) => ({
              playerId: rumor.player_id,
              text: rumor.text,
              summary: rumor.summary,
            })),
    },
  }
}
