import mysql, { type PoolConnection } from 'mysql2/promise'

// shortcut: 개발용 접속 정보를 그대로 적음, 배포할 때 환경 변수로 바꾼다.
export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? '127.0.0.1',
  user: 'poker',
  password: 'poker',
  database: 'stock_poker',
})

// 안에서 한 DB 작업을 모두 저장하거나, 중간에 에러가 나면 모두 취소한다.
export async function transaction<T>(work: (connection: PoolConnection) => Promise<T>) {
  const connection = await pool.getConnection()
  try {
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
