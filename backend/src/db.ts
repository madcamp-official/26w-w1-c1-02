import mysql, { type PoolConnection } from 'mysql2/promise'

// 기본값은 개발용이다. 배포할 때는 deploy/compose.prod.yaml이 환경 변수로 넘긴다.
export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? '127.0.0.1',
  user: 'poker',
  password: process.env.DB_PASSWORD ?? 'poker',
  database: 'stock_poker',
})

// 안에서 한 DB 작업을 모두 저장하거나, 중간에 에러가 나면 모두 취소한다.
// 다른 방과 서로 막히면 MySQL이 한쪽을 취소하므로, 세 번까지 처음부터 다시 한다.
export async function transaction<T>(work: (connection: PoolConnection) => Promise<T>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await runOnce(work)
    } catch (error) {
      const isDeadlock = (error as { code?: string }).code === 'ER_LOCK_DEADLOCK'
      if (!isDeadlock || attempt === 3) throw error
    }
  }
}

async function runOnce<T>(work: (connection: PoolConnection) => Promise<T>) {
  const connection = await pool.getConnection()
  try {
    // 실제로 있는 줄만 잠근다. 기본 설정은 빈자리까지 잠가서 여러 방이 동시에 거래하면 서로 막힌다.
    // 같은 방의 요청은 lockRoom이 한 줄로 세우므로 이 설정으로도 값이 꼬이지 않는다.
    await connection.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED')
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
