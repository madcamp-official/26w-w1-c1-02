import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import test, { after } from 'node:test'
import type { RowDataPacket } from 'mysql2/promise'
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
  const inGames = 'game_id IN (SELECT id FROM games WHERE room_id = ?)'
  for (const code of codes) {
    const [[room]] = await pool.query<RowDataPacket[]>('SELECT id FROM rooms WHERE code = ?', [
      code,
    ])
    for (const sql of [
      `DELETE FROM trades WHERE round_id IN (SELECT id FROM rounds WHERE ${inGames})`,
      `DELETE FROM holdings WHERE game_player_id IN
         (SELECT id FROM game_players WHERE ${inGames})`,
      `DELETE FROM rumors WHERE round_id IN (SELECT id FROM rounds WHERE ${inGames})`,
      `DELETE FROM event_effects WHERE event_id IN (SELECT id FROM events WHERE ${inGames})`,
      `DELETE FROM events WHERE ${inGames}`,
      `DELETE FROM rounds WHERE ${inGames}`,
      `DELETE FROM round_infos WHERE ${inGames}`,
      `DELETE FROM game_players WHERE ${inGames}`,
      'DELETE FROM games WHERE room_id = ?',
      'DELETE FROM players WHERE room_id = ?',
      'DELETE FROM rooms WHERE id = ?',
    ]) {
      await pool.query(sql, [room.id])
    }
  }
  await pool.end()
})

async function post(path: string, body: object, token?: string) {
  const res = await fetch(baseUrl + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

const start = (code: string, token: string) => post(`/${code}/start`, {}, token)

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

test('the host starts a game and bots fill the empty seats', { skip }, async () => {
  const host = await createRoom()
  const guest = (await post(`/${host.code}/players`, { nickname: '여우' })).body
  assert.equal((await start(host.code, guest.token)).status, 403)
  assert.deepEqual(await start(host.code, host.token), { status: 200, body: { status: 'PLAYING' } })
  assert.equal((await start(host.code, host.token)).status, 409)
  assert.equal((await post(`/${host.code}/players`, { nickname: '늦음' })).status, 409)

  const { body } = await getState(host.code, host.token)
  assert.equal(body.status, 'PLAYING')
  assert.equal(body.round, 1)
  assert.equal(body.phase, 'SHARE')
  assert.ok(body.remainingSeconds > 15 && body.remainingSeconds <= 20)
  assert.equal(body.readyCount, 2)
  // 사람이 이미 "여우"를 쓰면 봇은 다른 이름을 쓴다.
  assert.deepEqual(
    body.players.map((player: { nickname: string; isBot: boolean }) => [
      player.nickname,
      player.isBot,
    ]),
    [
      ['지민', false],
      ['여우', false],
      ['고래', true],
      ['불개미', true],
    ],
  )
  assert.deepEqual(body.me, {
    playerId: host.playerId,
    isReady: false,
    cash: 10000000,
    totalAsset: 10000000,
    tradeCount: 0,
    holdings: [],
  })
  assert.deepEqual(body.companies[2], {
    companyId: 3,
    name: '온누리제약',
    price: 76000,
    changeAmount: null,
    changeRate: null,
    mood: null,
    history: [{ round: 0, price: 76000 }],
  })
  assert.equal(body.companies.length, 4)
  assert.deepEqual(body.rumors, [])
  assert.equal(body.result, null)
  assert.equal(body.ranking, null)
})

test('each player gets a different clue and cannot see the others', { skip }, async () => {
  const host = await createRoom()
  const people = [host]
  for (const nickname of ['가', '나', '다']) {
    people.push((await post(`/${host.code}/players`, { nickname })).body)
  }
  await start(host.code, host.token)
  const clues = []
  for (const person of people) {
    const { body } = await getState(host.code, person.token)
    assert.equal(body.me.playerId, person.playerId)
    assert.equal(body.myClue.sharedIsTrue, null)
    assert.deepEqual(Object.keys(body.myClue.true), ['title', 'subtitle', 'text'])
    clues.push(body.myClue.true.text)
  }
  assert.equal(new Set(clues).size, 4)
  const { body } = await getState(host.code, host.token)
  for (const clue of clues.slice(1)) assert.ok(!JSON.stringify(body).includes(clue))
})

test('pressing start twice at once makes only one game', { skip }, async () => {
  const host = await createRoom()
  const results = await Promise.all([start(host.code, host.token), start(host.code, host.token)])
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409])
  const [games] = await pool.query<RowDataPacket[]>(
    'SELECT games.id FROM games JOIN rooms ON rooms.id = room_id WHERE code = ?',
    [host.code],
  )
  assert.equal(games.length, 1)
})

test('during a game an idle player is disconnected but keeps the seat', { skip }, async () => {
  const host = await createRoom()
  const guest = (await post(`/${host.code}/players`, { nickname: '여우' })).body
  await start(host.code, host.token)
  await pool.query(
    'UPDATE players SET last_seen_at = UTC_TIMESTAMP() - INTERVAL 3 MINUTE WHERE id = ?',
    [guest.playerId],
  )
  const { body } = await getState(host.code, host.token)
  assert.equal(body.players[1].isConnected, false)
  assert.equal(body.players[1].hasLeft, false)
  assert.equal(body.readyCount, 3)
  const back = await getState(host.code, guest.token)
  assert.equal(back.status, 200)
  assert.equal(back.body.players[1].isConnected, true)
})

test('a finished room can start a new game with new bots', { skip }, async () => {
  const host = await createRoom()
  await start(host.code, host.token)
  const before = (await getState(host.code, host.token)).body
  // 게임을 끝내는 API가 아직 없어서 DB에서 직접 끝난 상태로 바꾼다.
  await pool.query(
    `UPDATE rooms JOIN games ON room_id = rooms.id
     SET rooms.status = 'FINISHED', games.status = 'FINISHED' WHERE code = ?`,
    [host.code],
  )
  assert.equal((await start(host.code, host.token)).status, 200)
  const after = (await getState(host.code, host.token)).body
  assert.equal(after.players.length, 4)
  assert.equal(after.players[0].isHost, true)
  assert.notEqual(after.players[1].playerId, before.players[1].playerId)
})

// 기다리지 않고 지금 단계의 시간을 끝낸다.
async function endPhase(code: string) {
  await pool.query(
    `UPDATE rounds JOIN games ON games.id = game_id JOIN rooms ON rooms.id = room_id
     SET phase_ends_at = UTC_TIMESTAMP() WHERE code = ?`,
    [code],
  )
}

test('the phase moves on when everyone is done', { skip }, async () => {
  const host = await createRoom()
  const guest = (await post(`/${host.code}/players`, { nickname: '가' })).body
  await start(host.code, host.token)
  const before = (await getState(host.code, guest.token)).body
  const rumor = (isTrue: unknown, token: string) => post(`/${host.code}/rumor`, { isTrue }, token)
  const ready = (phase: string, token: string) => post(`/${host.code}/ready`, { phase }, token)

  assert.equal((await rumor('false', host.token)).status, 400)
  assert.equal((await rumor(true, 'wrong')).status, 401)
  assert.deepEqual(await rumor(false, host.token), {
    status: 200,
    body: { isTrue: false, isReady: true },
  })
  assert.equal((await rumor(true, host.token)).status, 409)
  const waiting = (await getState(host.code, host.token)).body
  assert.equal(waiting.phase, 'SHARE')
  assert.equal(waiting.readyCount, 3)
  assert.equal(waiting.me.isReady, true)
  assert.equal(waiting.myClue.sharedIsTrue, false)
  assert.deepEqual(waiting.rumors, [])

  await rumor(true, guest.token)
  const check = (await getState(host.code, host.token)).body
  assert.equal(check.phase, 'CHECK')
  assert.ok(check.remainingSeconds > 35 && check.remainingSeconds <= 40)
  assert.equal(check.me.isReady, false)
  assert.equal(check.rumors.length, 4)
  assert.deepEqual(Object.keys(check.rumors[0]).sort(), ['playerId', 'summary', 'text'])
  assert.equal(check.rumors[0].text, waiting.myClue.false.text)
  assert.equal(check.rumors[1].text, before.myClue.true.text)

  assert.equal((await rumor(true, guest.token)).status, 409)
  assert.equal((await ready('SHARE', host.token)).status, 400)
  assert.equal((await ready('TRADE', host.token)).status, 409)
  assert.deepEqual(await ready('CHECK', host.token), { status: 200, body: { isReady: true } })
  assert.equal((await getState(host.code, host.token)).body.phase, 'CHECK')
  await ready('CHECK', guest.token)
  assert.equal((await getState(host.code, host.token)).body.phase, 'TRADE')
  assert.equal((await ready('CHECK', host.token)).status, 409)
})

test('when time is over the truth is shared and the phase moves on', { skip }, async () => {
  const host = await createRoom()
  await start(host.code, host.token)
  await endPhase(host.code)
  // 늦게 도착한 거짓 선택은 받지 않는다.
  assert.equal((await post(`/${host.code}/rumor`, { isTrue: false }, host.token)).status, 409)
  const { body } = await getState(host.code, host.token)
  assert.equal(body.phase, 'CHECK')
  assert.equal(body.myClue.sharedIsTrue, true)
  assert.equal(body.rumors[0].text, body.myClue.true.text)
})

test('the game does not wait for people who left or lost connection', { skip }, async () => {
  const host = await createRoom()
  const left = (await post(`/${host.code}/players`, { nickname: '가' })).body
  const lost = (await post(`/${host.code}/players`, { nickname: '나' })).body
  await start(host.code, host.token)
  await post(`/${host.code}/leave`, {}, left.token)
  await pool.query(
    'UPDATE players SET last_seen_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE id = ?',
    [lost.playerId],
  )
  assert.equal((await getState(host.code, host.token)).body.phase, 'SHARE')
  await post(`/${host.code}/rumor`, { isTrue: false }, host.token)
  const { body } = await getState(host.code, host.token)
  assert.equal(body.phase, 'CHECK')
  assert.equal(body.players.length, 4)
  assert.equal(body.rumors.length, 4)
})

test('rumors and ready are refused outside a game', { skip }, async () => {
  const host = await createRoom()
  assert.equal((await post(`/${host.code}/rumor`, { isTrue: true }, host.token)).status, 409)
  assert.equal((await post(`/${host.code}/ready`, { phase: 'CHECK' }, host.token)).status, 409)
})

// 봇 3명과 시작해서 거래 단계까지 간다.
async function startTrading() {
  const host = await createRoom()
  await start(host.code, host.token)
  await post(`/${host.code}/rumor`, { isTrue: true }, host.token)
  await post(`/${host.code}/ready`, { phase: 'CHECK' }, host.token)
  const trade = (companyId: unknown, side: unknown, quantity: unknown) =>
    post(`/${host.code}/trades`, { companyId, side, quantity }, host.token)
  return { ...host, trade }
}

test('buying and selling changes cash, holdings and total asset', { skip }, async () => {
  const { code, token, trade } = await startTrading()
  // 명세의 완료 기준: 54,000원에 10주를 사고 3주를 팔면 현금 9,622,000원, 7주.
  assert.deepEqual(await trade(1, 'BUY', 10), {
    status: 201,
    body: {
      cash: 9460000,
      tradeCount: 1,
      holding: { companyId: 1, quantity: 10, avgPrice: 54000 },
    },
  })
  assert.deepEqual((await trade(1, 'SELL', 3)).body, {
    cash: 9622000,
    tradeCount: 2,
    holding: { companyId: 1, quantity: 7, avgPrice: 54000 },
  })
  const { me } = (await getState(code, token)).body
  assert.equal(me.cash, 9622000)
  assert.equal(me.totalAsset, 10000000)
  assert.equal(me.tradeCount, 2)
  assert.deepEqual(me.holdings, [{ companyId: 1, quantity: 7, avgPrice: 54000 }])

  assert.deepEqual((await trade(1, 'SELL', 7)).body, {
    cash: 10000000,
    tradeCount: 3,
    holding: { companyId: 1, quantity: 0, avgPrice: 0 },
  })
  assert.deepEqual((await getState(code, token)).body.me.holdings, [])
})

test('the average price mixes the old and new prices', { skip }, async () => {
  const { playerId, trade } = await startTrading()
  await trade(1, 'BUY', 10)
  // 가격이 바뀐 상황을 만들려고 먼저 산 주식의 평단가를 44,000원으로 바꾼다.
  await pool.query(
    `UPDATE holdings SET avg_price = 44000
     WHERE game_player_id = (SELECT id FROM game_players WHERE player_id = ?)`,
    [playerId],
  )
  assert.equal((await trade(1, 'BUY', 10)).body.holding.avgPrice, 49000)
  assert.equal((await trade(1, 'SELL', 5)).body.holding.avgPrice, 49000)
})

test('wrong orders are refused and change nothing', { skip }, async () => {
  const { code, token, trade } = await startTrading()
  for (const quantity of [0, -1, 1.5, '10', null, undefined]) {
    assert.equal((await trade(1, 'BUY', quantity)).status, 400, String(quantity))
  }
  assert.equal((await trade(1, 'HOLD', 1)).status, 400)
  assert.equal((await trade('1', 'BUY', 1)).status, 400)
  assert.equal((await trade(99, 'BUY', 1)).status, 404)
  // 1,000만 원으로는 54,000원짜리를 185주까지 살 수 있다.
  assert.equal((await trade(1, 'BUY', 186)).status, 409)
  assert.equal((await trade(1, 'SELL', 1)).status, 409)
  const { me } = (await getState(code, token)).body
  assert.equal(me.cash, 10000000)
  assert.equal(me.tradeCount, 0)
  assert.equal((await trade(1, 'BUY', 185)).status, 201)
})

test('orders sent at the same time never spend the same money twice', { skip }, async () => {
  const { code, token, trade } = await startTrading()
  const results = await Promise.all([trade(1, 'BUY', 185), trade(1, 'BUY', 185)])
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409])
  assert.equal((await getState(code, token)).body.me.cash, 10000)
})

test('orders are refused outside the trade phase and after finishing', { skip }, async () => {
  const early = await createRoom()
  await start(early.code, early.token)
  const order = { companyId: 1, side: 'BUY', quantity: 1 }
  assert.equal((await post(`/${early.code}/trades`, order, early.token)).status, 409)

  const { code, token, trade } = await startTrading()
  assert.equal((await post(`/${code}/ready`, { phase: 'TRADE' }, token)).status, 200)
  assert.equal((await trade(1, 'BUY', 1)).status, 409)
})
