import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { readChat } from './chat.ts'
import { transaction } from './db.ts'
import { START_CASH } from './games.ts'
import { countTrades, readHoldings } from './orders.ts'
import { advancePhase } from './phases.ts'
import { readCompanies } from './prices.ts'
import { authenticate, lockRoom, markSeen, removeIdlePlayers } from './rooms.ts'
import { readRound } from './rounds.ts'
import { readAssets, readResult } from './settlement.ts'

// 상태 조회: 프론트가 1초마다 불러서 화면에 보여줄 내용을 받는다.
export async function getState(code: string, token: string | undefined) {
  return transaction(async (connection) => {
    // 1. 누구인지 확인하고, 시간이 지난 일을 먼저 처리한다.
    const room = await lockRoom(connection, code)
    if (room.status !== 'PLAYING') await removeIdlePlayers(connection, room.id)
    const playerId = await authenticate(connection, room.id, token)
    await markSeen(connection, playerId)
    if (room.status === 'PLAYING') {
      await markDisconnected(connection, room.id)
      await advancePhase(connection, room)
    }

    // 2. 방에 있는 사람을 읽는다. 게임 중에 나간 사람도 이번 판 참가자이므로 남긴다.
    const round = room.status === 'LOBBY' ? undefined : await readRound(connection, room.id)
    const [players] = await connection.execute<RowDataPacket[]>(
      `SELECT id, nickname, is_host, is_bot, is_connected, has_left
       FROM players
       WHERE room_id = ?
         AND (NOT has_left OR id IN (SELECT player_id FROM game_players WHERE game_id = ?))
       ORDER BY id`,
      [room.id, round?.game_id ?? 0],
    )

    // 3. 대기실 모양을 기본으로 하고, 게임 정보가 있으면 덮어쓴다.
    return {
      status: room.status,
      isPublic: Boolean(room.is_public),
      roundSeconds: room.round_seconds,
      round: null,
      roundTitle: null,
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
      ...(round && (await readMarket(connection, round, playerId))),
      ...(round && room.status === 'PLAYING' && (await readPlaying(connection, round, playerId))),
      ...(round && room.status === 'FINISHED' && (await readRanking(connection, round.game_id))),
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

// 게임 중과 게임이 끝난 뒤에 모두 필요한 정보: 회사 가격과 내 자산.
async function readMarket(connection: PoolConnection, round: RowDataPacket, playerId: number) {
  const companies = await readCompanies(connection, round.game_id)
  // 남의 자산이 섞이지 않도록 내 것만 읽는다. 이번 판에 없던 사람은 null이다.
  const [[mine]] = await connection.execute<RowDataPacket[]>(
    'SELECT id, cash, is_ready FROM game_players WHERE game_id = ? AND player_id = ?',
    [round.game_id, playerId],
  )
  const holdings = mine ? await readHoldings(connection, mine.id) : []
  // 순위는 모두의 총자산으로 구하지만, 응답에는 내 것만 넣는다.
  const assets = await readAssets(connection, round.game_id, companies)
  const myAsset = assets.find((asset) => asset.id === mine?.id)
  return {
    me: myAsset
      ? {
          playerId,
          isReady: Boolean(mine.is_ready),
          cash: mine.cash,
          totalAsset: myAsset.total,
          rank: myAsset.rank,
          tradeCount: await countTrades(connection, round.id, mine.id),
          holdings,
        }
      : null,
    companies: companies.map(({ id, name, price, correction, history }) => {
      // 첫 결과가 나오기 전에는 비교할 가격이 없어서 null이다.
      const before = history.at(-2)?.price
      return {
        companyId: id,
        name,
        price,
        changeAmount: before ? price - before : null,
        changeRate: before ? percent(price - before, before) : null,
        mood: correction.rate > 0 ? 'HOT' : correction.rate < 0 ? 'COLD' : null,
        history,
      }
    }),
  }
}

// 게임 중에만 필요한 정보: 라운드, 내 카드, 소문, 결과.
async function readPlaying(connection: PoolConnection, round: RowDataPacket, playerId: number) {
  // 봇과 연결이 끊긴 사람은 완료로 세고, 나간 사람은 세지 않는다.
  const [[ready]] = await connection.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS count
     FROM game_players JOIN players ON players.id = game_players.player_id
     WHERE game_id = ? AND NOT has_left AND (is_ready OR is_bot OR NOT is_connected)`,
    [round.game_id],
  )
  const [rumors] = await connection.execute<RowDataPacket[]>(
    `SELECT player_id, is_true, events.*
     FROM rumors
     JOIN events ON events.id = rumors.event_id
     JOIN game_players ON game_players.id = rumors.game_player_id
     WHERE round_id = ? ORDER BY player_id`,
    [round.id],
  )
  const [[info]] = await connection.execute<RowDataPacket[]>(
    'SELECT title FROM round_infos WHERE game_id = ? AND round_no = ?',
    [round.game_id, round.round_no],
  )
  const mine = rumors.find((rumor) => rumor.player_id === playerId)
  return {
    round: round.round_no,
    roundTitle: info.title,
    ...(round.phase === 'CHECK' && { messages: await readChat(connection, round.id) }),
    phase: round.phase,
    remainingSeconds: round.remaining,
    readyCount: ready.count,
    myClue: mine && {
      sharedIsTrue: mine.is_true === null ? null : Boolean(mine.is_true),
      true: { title: mine.true_title, subtitle: mine.true_subtitle, text: mine.true_text },
      false: { title: mine.false_title, subtitle: mine.false_subtitle, text: mine.false_text },
    },
    // 소문은 공유 시간이 끝난 뒤에만 보낸다. 진실인지 거짓인지는 알려주지 않는다.
    rumors:
      round.phase === 'SHARE'
        ? []
        : rumors.map((rumor) => ({
            playerId: rumor.player_id,
            text: rumor.is_true ? rumor.true_text : rumor.false_text,
            summary: rumor.is_true ? rumor.true_summary : rumor.false_summary,
          })),
    result: round.phase === 'RESULT' ? await readResult(connection, round) : null,
  }
}

// 최종 순위를 읽는다.
async function readRanking(connection: PoolConnection, gameId: number) {
  const [players] = await connection.execute<RowDataPacket[]>(
    `SELECT player_id, final_asset, final_rank
     FROM game_players WHERE game_id = ? ORDER BY final_rank, player_id`,
    [gameId],
  )
  return {
    ranking: players.map((player) => ({
      rank: player.final_rank,
      playerId: player.player_id,
      totalAsset: player.final_asset,
      profitRate: percent(player.final_asset - START_CASH, START_CASH),
    })),
  }
}

// 비율(%)을 소수점 둘째 자리까지 구한다.
function percent(part: number, whole: number) {
  return Math.round((part / whole) * 10000) / 100
}
