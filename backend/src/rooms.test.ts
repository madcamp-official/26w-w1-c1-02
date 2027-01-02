import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import test, { after } from 'node:test'
import { app } from './app.ts'
import { pool } from './db.ts'

// 실제 DB가 필요하다. DB가 꺼져 있으면 건너뛴다.
const skip = await pool.query('SELECT 1').then(
  () => false,
  () => 'DB가 꺼져 있음: docker compose up -d db',
)
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/rooms`
const codes: string[] = []

after(async () => {
  server.close()
  // 테스트가 만든 방만 지운다.
  for (const code of codes) {
    await pool.query(
      'DELETE players FROM players JOIN rooms ON rooms.id = players.room_id WHERE code = ?',
      [code],
    )
    await pool.query('DELETE FROM rooms WHERE code = ?', [code])
  }
  await pool.end()
})

async function post(path: string, body: object) {
  const res = await fetch(baseUrl + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

async function getState(code: string, token?: string) {
  const res = await fetch(`${baseUrl}/${code}/state`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  return { status: res.status, body: await res.json() }
}

async function createRoom() {
  const { body } = await post('', { nickname: '지민', roundSeconds: 120 })
  codes.push(body.code)
  return body
}

test('a joined player appears in the lobby without leaking tokens', { skip }, async () => {
  const host = await createRoom()
  const guest = await post(`/${host.code}/players`, { nickname: '여우' })
  assert.equal(guest.status, 201)
  assert.deepEqual(Object.keys(guest.body).sort(), ['playerId', 'token'])

  const state = await getState(host.code, guest.body.token)
  assert.equal(state.status, 200)
  const common = { isBot: false, isConnected: true, hasLeft: false }
  assert.deepEqual(state.body, {
    status: 'LOBBY',
    roundSeconds: 120,
    round: null,
    phase: null,
    remainingSeconds: null,
    readyCount: 0,
    players: [
      { playerId: host.playerId, nickname: '지민', isHost: true, ...common },
      { playerId: guest.body.playerId, nickname: '여우', isHost: false, ...common },
    ],
    me: null,
    myClue: null,
    companies: [],
    rumors: [],
    result: null,
    ranking: null,
  })
})

test('only four people fit even when they join at the same time', { skip }, async () => {
  const { code } = await createRoom()
  const results = await Promise.all(
    ['가', '나', '다', '라', '마'].map((nickname) => post(`/${code}/players`, { nickname })),
  )
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 201, 201, 409, 409])
})

test('joining a playing or missing room is rejected', { skip }, async () => {
  const { code } = await createRoom()
  await pool.query(`UPDATE rooms SET status = 'PLAYING' WHERE code = ?`, [code])
  assert.equal((await post(`/${code}/players`, { nickname: '여우' })).status, 409)
  assert.equal((await post('/000000/players', { nickname: '여우' })).status, 404)
})

test('state checks the token and the room', { skip }, async () => {
  const room = await createRoom()
  const other = await createRoom()
  assert.equal((await getState(room.code)).status, 401)
  assert.equal((await getState(room.code, 'wrong')).status, 401)
  assert.equal((await getState(room.code, other.token)).status, 403)
  assert.equal((await getState('000000', room.token)).status, 404)
})

test(
  'an idle host leaves after two minutes and the next player becomes host',
  { skip },
  async () => {
    const host = await createRoom()
    const guest = await post(`/${host.code}/players`, { nickname: '여우' })
    await pool.query(
      'UPDATE players SET last_seen_at = UTC_TIMESTAMP() - INTERVAL 3 MINUTE WHERE id = ?',
      [host.playerId],
    )
    const { body } = await getState(host.code, guest.body.token)
    assert.equal(body.players.length, 1)
    assert.equal(body.players[0].nickname, '여우')
    assert.equal(body.players[0].isHost, true)
    assert.equal((await getState(host.code, host.token)).status, 403)
  },
)

test('leaving frees the seat, passes the host on and ends the token', { skip }, async () => {
  const host = await createRoom()
  const guest = await post(`/${host.code}/players`, { nickname: '여우' })
  const leave = (token: string) =>
    fetch(`${baseUrl}/${host.code}/leave`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })

  const res = await leave(host.token)
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { hasLeft: true })

  const { body } = await getState(host.code, guest.body.token)
  assert.equal(body.players.length, 1)
  assert.equal(body.players[0].playerId, guest.body.playerId)
  assert.equal(body.players[0].isHost, true)
  assert.equal((await getState(host.code, host.token)).status, 403)
  assert.equal((await leave(host.token)).status, 403)
  assert.equal((await leave('wrong')).status, 401)
})
