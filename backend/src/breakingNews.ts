import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'

const headlines = [
  { text: '주력 생산 공장에 대형 화재, 가동 전면 중단', changeRate: -80 },
  { text: 'CEO, 중국 스파이와 불륜 의혹… 긴급 이사회 소집', changeRate: -70 },
  { text: '회계팀, 매출에 0 하나 더 붙여… “키보드 탓”', changeRate: -60 },
  { text: '신사옥 착공 첫날, 지하에서 금맥 발견', changeRate: 80 },
  { text: '세계 최대 투자사, 경영권 인수 깜짝 발표', changeRate: 70 },
  { text: '사내 해커톤 우승작, 해외 특허료 대박', changeRate: 60 },
]

// 남은 라운드 중 이번 차례를 뽑을 확률. 마지막에는 반드시 뽑힌다.
export function drawBreakingNews(
  companies: { id: number }[],
  remainingRounds: number,
  random = Math.random,
) {
  if (random() >= 1 / remainingRounds) return null
  const company = companies[Math.floor(random() * companies.length)]
  return { companyId: company.id, ...headlines[Math.floor(random() * headlines.length)] }
}

export async function hasBreakingNews(connection: PoolConnection, gameId: number) {
  const [rows] = await connection.execute<RowDataPacket[]>(
    "SELECT 1 FROM events WHERE game_id = ? AND true_title = '돌발 속보' LIMIT 1",
    [gameId],
  )
  return rows.length > 0
}

// 거래 마감 후에만 추가한다. 참가자에게 배정되지 않아 rumors에는 연결하지 않는다.
export async function saveBreakingNews(
  connection: PoolConnection,
  gameId: number,
  roundNo: number,
  news: NonNullable<ReturnType<typeof drawBreakingNews>>,
) {
  const [event] = await connection.execute<ResultSetHeader>(
    `INSERT INTO events
       (game_id, round_no, true_title, true_subtitle, true_text, true_summary,
        false_title, false_subtitle, false_text, false_summary)
     VALUES (?, ?, '돌발 속보', '', ?, ?, '', '', '', '')`,
    [gameId, roundNo, news.text, news.text],
  )
  await connection.execute(
    'INSERT INTO event_effects (event_id, company_id, change_rate) VALUES (?, ?, ?)',
    [event.insertId, news.companyId, news.changeRate],
  )
}

export async function readBreakingNews(
  connection: PoolConnection,
  gameId: number,
  roundNo: number,
) {
  const [[news]] = await connection.execute<RowDataPacket[]>(
    `SELECT company_id AS companyId, true_text AS text, change_rate AS changeRate
     FROM events JOIN event_effects ON event_id = events.id
     WHERE game_id = ? AND round_no = ? AND true_title = '돌발 속보'`,
    [gameId, roundNo],
  )
  return news ?? null
}
