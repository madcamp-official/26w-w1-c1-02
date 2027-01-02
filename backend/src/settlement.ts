import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import type { Holding } from './orders.ts'
import { applyRate, nextCorrection } from './correction.ts'
import {
  drawBreakingNews,
  hasBreakingNews,
  readBreakingNews,
  saveBreakingNews,
} from './breakingNews.ts'
import { readCompanies } from './prices.ts'

export const LAST_ROUND = 6

// 정산: 거래가 끝나면 사건과 거래 쏠림으로 회사마다 새 가격을 정한다.
export async function settleRound(connection: PoolConnection, round: RowDataPacket) {
  // 1. 이번 라운드 사건의 등락률을 회사별로 더한다.
  const [news] = await connection.execute<RowDataPacket[]>(
    `SELECT company_id, SUM(change_rate) AS rate
     FROM event_effects JOIN events ON events.id = event_id
     JOIN rumors ON rumors.event_id = events.id
     WHERE game_id = ? AND round_no = ? GROUP BY company_id`,
    [round.game_id, round.round_no],
  )
  // 2. 사람마다 회사별로 얼마나 더 샀는지(+) 팔았는지(-) 계산한다.
  const [orders] = await connection.execute<RowDataPacket[]>(
    `SELECT company_id, SUM(IF(side = 'BUY', 1, -1) * quantity * price) AS net
     FROM trades WHERE round_id = ? GROUP BY company_id, game_player_id`,
    [round.id],
  )
  const [holders] = await connection.execute<RowDataPacket[]>(
    `SELECT company_id, COUNT(*) AS count, SUM(quantity) AS quantity
     FROM holdings JOIN game_players ON game_players.id = game_player_id
     WHERE game_id = ? GROUP BY company_id`,
    [round.game_id],
  )

  const companies = await readCompanies(connection, round.game_id)
  const shock = (await hasBreakingNews(connection, round.game_id))
    ? null
    : drawBreakingNews(companies, LAST_ROUND - round.round_no + 1)
  if (shock) await saveBreakingNews(connection, round.game_id, round.round_no, shock)

  for (const company of companies) {
    const isMine = (row: RowDataPacket) => row.company_id === company.id
    // MySQL은 SUM 결과를 글자로 주므로 숫자로 바꾼다.
    const storyRate = Number(news.find(isMine)?.rate ?? 0)
    const holding = holders.find(isMine)
    const nets = orders.filter(isMine).map((order) => Number(order.net))

    // 3. 기준가에는 사건만, 거래가에는 과열·저평가까지 반영한다.
    // 속보는 시나리오 반영 후의 가격에 곱한다. 악재가 겹쳐도 주가는 최소 1원이다.
    const storyPrice = applyRate(company.basePrice, storyRate)
    const shockRate = shock?.companyId === company.id ? shock.changeRate : 0
    const basePrice = Math.max(1, applyRate(storyPrice, shockRate))
    const newsRate = shockRate
      ? ((basePrice - company.basePrice) * 100) / company.basePrice
      : storyRate
    const correction =
      round.round_no === LAST_ROUND
        ? { rate: 0, streak: 0 } // 마지막에는 거품을 모두 걷어낸다.
        : nextCorrection(company.correction, {
            newsRate,
            netAmount: nets.reduce((sum, net) => sum + net, 0),
            buyers: nets.filter((net) => net > 0).length,
            sellers: nets.filter((net) => net < 0).length,
            holders: holding?.count ?? 0,
            holdingValue: Number(holding?.quantity ?? 0) * company.basePrice,
          })
    await connection.execute(
      `INSERT INTO round_prices
         (round_id, company_id, base_price, trade_price, correction_rate, streak)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        round.id,
        company.id,
        basePrice,
        Math.max(1, applyRate(basePrice, correction.rate)),
        correction.rate,
        correction.streak,
      ],
    )
  }
}

// 라운드 결과: 정산한 뒤 모두의 손익, 실제 사건, 거짓말한 사람을 보여준다.
export async function readResult(connection: PoolConnection, round: RowDataPacket) {
  const companies = await readCompanies(connection, round.game_id)
  const [holdings] = await connection.execute<RowDataPacket[]>(
    `SELECT player_id, company_id, quantity
     FROM game_players LEFT JOIN holdings ON game_player_id = game_players.id
     WHERE game_id = ? ORDER BY player_id`,
    [round.game_id],
  )
  // 거래는 고정된 가격으로 하므로, 손익은 지금 가진 주식의 가격 변화만큼 생긴다.
  const profits = new Map<number, number>()
  for (const holding of holdings) {
    const company = companies.find((company) => company.id === holding.company_id)
    const [before, after] = company?.history.slice(-2) ?? []
    const change = company ? holding.quantity * (after.price - before.price) : 0
    profits.set(holding.player_id, (profits.get(holding.player_id) ?? 0) + change)
  }

  const events = await readEvents(connection, round.game_id, round.round_no)
  return {
    breakingNews: await readBreakingNews(connection, round.game_id, round.round_no),
    profits: [...profits].map(([playerId, profit]) => ({ playerId, profit })),
    // 결과 화면에는 거짓 문장(falseText)이 필요 없어서 뺀다.
    events: events.map(({ playerId, isTrue, trueText, effects }) => ({
      playerId,
      isTrue,
      trueText,
      effects,
    })),
  }
}

// 한 라운드의 사건 4개와 등락률, 누가 진실·거짓을 골랐는지 읽는다.
export async function readEvents(connection: PoolConnection, gameId: number, roundNo: number) {
  const [events] = await connection.execute<RowDataPacket[]>(
    `SELECT player_id, is_true, true_text, false_text, event_id
     FROM rumors
     JOIN events ON events.id = event_id
     JOIN game_players ON game_players.id = game_player_id
     WHERE events.game_id = ? AND round_no = ? ORDER BY player_id`,
    [gameId, roundNo],
  )
  const [effects] = await connection.execute<RowDataPacket[]>(
    `SELECT event_id, company_id, change_rate
     FROM event_effects JOIN events ON events.id = event_id
     WHERE game_id = ? AND round_no = ? ORDER BY company_id`,
    [gameId, roundNo],
  )
  return events.map((event) => ({
    playerId: event.player_id as number,
    isTrue: Boolean(event.is_true),
    trueText: event.true_text as string,
    falseText: event.false_text as string,
    effects: effects
      .filter((effect) => effect.event_id === event.event_id)
      .map((effect) => ({ companyId: effect.company_id, changeRate: effect.change_rate })),
  }))
}

// 게임 끝: 모두의 총자산과 순위를 저장하고 방을 끝난 상태로 바꾼다.
export async function finishGame(connection: PoolConnection, gameId: number, roomId: number) {
  const companies = await readCompanies(connection, gameId)
  for (const { id, total, rank } of await readAssets(connection, gameId, companies)) {
    await connection.execute(
      'UPDATE game_players SET final_asset = ?, final_rank = ? WHERE id = ?',
      [total, rank, id],
    )
  }
  await connection.execute(`UPDATE games SET status = 'FINISHED' WHERE id = ?`, [gameId])
  await connection.execute(`UPDATE rooms SET status = 'FINISHED' WHERE id = ?`, [roomId])
}

// 이번 판 모두의 총자산과 순위를 지금 가격으로 계산한다.
export async function readAssets(
  connection: PoolConnection,
  gameId: number,
  companies: { id: number; price: number }[],
) {
  const [players] = await connection.execute<RowDataPacket[]>(
    'SELECT id, cash FROM game_players WHERE game_id = ?',
    [gameId],
  )
  const [holdings] = await connection.execute<RowDataPacket[]>(
    `SELECT game_player_id, company_id AS companyId, quantity
     FROM holdings JOIN game_players ON game_players.id = game_player_id WHERE game_id = ?`,
    [gameId],
  )
  // 1. 사람마다 현금에 가진 주식의 값을 더한다.
  const assets = players.map((player) => {
    const mine = holdings.filter((holding) => holding.game_player_id === player.id)
    const total: number = player.cash + stockValue(mine as Holding[], companies)
    return { id: player.id as number, total }
  })
  // 2. 나보다 많은 사람 수에 1을 더하면 순위다. 총자산이 같으면 순위도 같다.
  return assets.map((mine) => ({
    ...mine,
    rank: assets.filter((other) => other.total > mine.total).length + 1,
  }))
}

// 가진 주식을 지금 가격으로 모두 더한다.
export function stockValue(
  holdings: { companyId: number; quantity: number }[],
  companies: { id: number; price: number }[],
) {
  return holdings.reduce((sum, holding) => {
    const price = companies.find((company) => company.id === holding.companyId)?.price ?? 0
    return sum + holding.quantity * price
  }, 0)
}
