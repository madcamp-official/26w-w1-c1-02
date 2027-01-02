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
      `DELETE FROM round_prices WHERE round_id IN (SELECT id FROM rounds WHERE ${inGames})`,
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

const getState = (code: string, token?: string) => get(`/${code}/state`, token)

async function get(path: string, token?: string) {
  const res = await fetch(baseUrl + path, {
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
    isPublic: false,
    roundSeconds: 120,
    round: null,
    roundTitle: null,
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
  assert.equal(body.roundTitle, '온누리제약, 신약 ‘폴라’ 개발 착수!')
  assert.equal(body.phase, 'SHARE')
  assert.ok(body.remainingSeconds > 15 && body.remainingSeconds <= 20)
  assert.equal(body.readyCount, 2)
  // 사람이 이미 "여우"를 쓰면 봇은 다른 이름을 쓴다.
  assert.deepEqual(
    body.players.map((player: { isBot: boolean }) => player.isBot),
    [false, false, true, true],
  )
  const names = body.players.map((player: { nickname: string }) => player.nickname)
  assert.equal(new Set(names).size, 4)
  // 봇끼리 성격이 다르고, 성격은 API로 새어 나가지 않는다.
  const [bots] = await pool.query<RowDataPacket[]>(
    `SELECT personality FROM players JOIN rooms ON rooms.id = room_id WHERE code = ? AND is_bot`,
    [host.code],
  )
  assert.equal(new Set(bots.map((bot) => bot.personality)).size, 2)
  for (const { personality } of bots) {
    assert.ok(personality && !JSON.stringify(body).includes(personality))
  }
  assert.deepEqual(body.me, {
    playerId: host.playerId,
    isReady: false,
    cash: 10000000,
    totalAsset: 10000000,
    rank: 1,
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
// 가격과 순위를 정확히 확인하는 테스트에서는 봇이 거래하지 못하게 현금을 없앤다.
async function stopBots(code: string) {
  await pool.query(
    `UPDATE game_players JOIN players ON players.id = player_id
     JOIN rooms ON rooms.id = room_id SET cash = 0 WHERE code = ? AND is_bot`,
    [code],
  )
}

async function startTrading() {
  const host = await createRoom()
  await start(host.code, host.token)
  await stopBots(host.code)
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

test('my rank during a game counts stocks and ties', { skip }, async () => {
  const host = await createRoom()
  const { code, token } = host
  const guest = (await post(`/${code}/players`, { nickname: '가' })).body
  await start(code, token)
  for (const person of [host, guest]) await post(`/${code}/rumor`, { isTrue: true }, person.token)
  for (const person of [host, guest]) {
    await post(`/${code}/ready`, { phase: 'CHECK' }, person.token)
  }
  const rankOf = async (person: { token: string }) =>
    (await getState(code, person.token)).body.me.rank

  // 주식을 사면 현금은 줄지만 총자산은 같으므로, 네 명 모두 공동 1위다.
  await post(`/${code}/trades`, { companyId: 1, side: 'BUY', quantity: 100 }, token)
  assert.equal(await rankOf(host), 1)
  assert.equal(await rankOf(guest), 1)

  // 1원이라도 적으면 공동 1위 세 명 다음인 4위다.
  await pool.query('UPDATE game_players SET cash = cash - 1 WHERE player_id = ?', [guest.playerId])
  assert.equal(await rankOf(host), 1)
  assert.equal(await rankOf(guest), 4)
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

const endTrade = (code: string, token: string) => post(`/${code}/ready`, { phase: 'TRADE' }, token)

test('after trading, prices move by the events and profits are shown', { skip }, async (t) => {
  const { code, token, playerId, trade } = await startTrading()
  await trade(3, 'BUY', 10)
  const before = (await getState(code, token)).body
  t.mock.method(Math, 'random', () => 0.9)
  await endTrade(code, token)

  const { body } = await getState(code, token)
  assert.equal(body.phase, 'RESULT')
  assert.ok(body.remainingSeconds > 15 && body.remainingSeconds <= 20)
  assert.equal(body.result.breakingNews, null)
  assert.equal(body.result.events.length, 4)
  assert.deepEqual(Object.keys(body.result.events[0]).sort(), [
    'effects',
    'isTrue',
    'playerId',
    'trueText',
  ])
  type Effect = { companyId: number; changeRate: number }
  const effects: Effect[] = body.result.events.flatMap(
    (event: { effects: Effect[] }) => event.effects,
  )
  for (const [i, company] of body.companies.entries()) {
    const old = before.companies[i].price
    const rate = effects
      .filter((effect) => effect.companyId === company.companyId)
      .reduce((sum, effect) => sum + effect.changeRate, 0)
    // 한 명만 샀으므로 과열은 생기지 않는다.
    assert.equal(company.price, Math.round((old * (100 + rate)) / 100))
    assert.equal(company.changeAmount, company.price - old)
    assert.equal(company.mood, null)
    assert.deepEqual(company.history, [
      { round: 0, price: old },
      { round: 1, price: company.price },
    ])
  }
  const profit = 10 * body.companies[2].changeAmount
  assert.deepEqual(body.result.profits[0], { playerId, profit })
  assert.equal(body.result.profits.length, 4)
  assert.equal(body.me.totalAsset, 10000000 + profit)
  assert.equal((await trade(3, 'SELL', 1)).status, 409)
})

test(
  'a surprise rally changes only its target and persists into the next round',
  { skip },
  async (t) => {
    const { code, token } = await startTrading()
    const before = (await getState(code, token)).body
    assert.equal(before.result, null)
    const draws = [0.01, 0.6, 0.51]
    t.mock.method(Math, 'random', () => draws.shift() ?? 0)
    await endTrade(code, token)
    const { body } = await getState(code, token)
    assert.equal(body.result.breakingNews.changeRate, 80)
    assert.equal(body.result.breakingNews.companyId, 3)
    assert.equal(body.result.events.length, 4)
    for (const [i, company] of body.companies.entries()) {
      let rate = 0
      for (const event of body.result.events) {
        for (const effect of event.effects)
          if (effect.companyId === company.companyId) rate += effect.changeRate
      }
      const normal = Math.round((before.companies[i].price * (100 + rate)) / 100)
      assert.equal(
        company.price,
        company.companyId === 3 ? Math.round((normal * 180) / 100) : normal,
      )
    }
    await post(`/${code}/ready`, { phase: 'RESULT' }, token)
    const next = (await getState(code, token)).body
    assert.equal(next.round, 2)
    assert.equal(next.companies[2].price, body.companies[2].price)
    assert.equal(next.result, null)
    // 남은 라운드마다 당첨값을 뽑아도 첫 속보 외에 추가 발생하지 않는다.
    for (let i = 0; i < 20; i++) {
      await endPhase(code)
      await getState(code, token)
    }
    const { rounds } = (await get(`/${code}/review`, token)).body
    assert.deepEqual(
      rounds.map((r: { breakingNews: unknown }) => r.breakingNews),
      [body.result.breakingNews, null, null, null, null, null],
    )
  },
)

test('the next round keeps stocks and trades at the new price', { skip }, async () => {
  const { code, token, trade } = await startTrading()
  await trade(3, 'BUY', 10)
  await endTrade(code, token)
  const result = (await getState(code, token)).body
  await post(`/${code}/ready`, { phase: 'RESULT' }, token)

  const next = (await getState(code, token)).body
  assert.equal(next.round, 2)
  assert.equal(next.phase, 'SHARE')
  assert.equal(next.result, null)
  assert.equal(next.me.tradeCount, 0)
  assert.deepEqual(next.me.holdings, result.me.holdings)
  assert.notEqual(next.myClue.true.text, result.myClue.true.text)

  await post(`/${code}/rumor`, { isTrue: true }, token)
  await post(`/${code}/ready`, { phase: 'CHECK' }, token)
  const sold = (await trade(3, 'SELL', 10)).body
  assert.equal(sold.cash, result.me.cash + 10 * result.companies[2].price)
})

test('six rounds lead to the final ranking and a new game', { skip }, async (t) => {
  const host = await createRoom()
  const { code, token } = host
  const guest = (await post(`/${code}/players`, { nickname: '가' })).body
  await start(code, token)
  await stopBots(code)
  const draw = t.mock.method(Math, 'random', () => 0.9)
  const titles = [
    '온누리제약, 신약 ‘폴라’ 개발 착수!',
    '하늘배송, 폭풍 속 첫 드론 시험 비행에 나선다!',
    '드론 안전 심사 시작… 폴라 운임 협상도 본격화',
    '한빛드론·태산드론, 독점 양산 계약 놓고 격돌!',
    '온누리제약, 첫 출하 앞두고 폴라 예약 접수!',
    '폴라 출시, 정오 전 첫 배송에 달렸다!',
  ]
  for (let round = 1; round <= 6; round++) {
    const { body: sharing } = await getState(code, token)
    assert.equal(sharing.phase, 'SHARE')
    assert.equal(sharing.roundTitle, titles[round - 1])
    for (const person of [host, guest]) {
      await post(`/${code}/rumor`, { isTrue: false }, person.token)
    }
    for (const phase of ['CHECK', 'TRADE', 'RESULT']) {
      if (phase === 'TRADE') {
        if (round === 6) draw.mock.mockImplementation(() => 0)
        const order = { companyId: 1, side: 'BUY', quantity: 5 }
        for (const person of [host, guest]) await post(`/${code}/trades`, order, person.token)
      }
      for (const person of [host, guest]) await post(`/${code}/ready`, { phase }, person.token)
      if (round === 6 && phase === 'TRADE') {
        const result = (await getState(code, token)).body.result
        assert.equal(result.breakingNews.changeRate, -80)
        assert.equal(result.breakingNews.companyId, 1)
        assert.deepEqual((await getState(code, guest.token)).body.result, result)
      }
    }
  }

  const { body } = await getState(code, token)
  assert.equal(body.status, 'FINISHED')
  assert.equal(body.round, null)
  assert.equal(body.roundTitle, null)
  assert.equal(body.phase, null)
  assert.equal(body.remainingSeconds, null)
  assert.equal(body.myClue, null)
  assert.equal(body.result, null)
  assert.deepEqual(body.rumors, [])
  assert.equal(body.companies[0].history.length, 7)
  assert.ok(body.companies.every((company: { mood: string | null }) => company.mood === null))

  type Rank = { rank: number; playerId: number; totalAsset: number; profitRate: number }
  const ranking: Rank[] = body.ranking
  const mine = ranking.find((row) => row.playerId === host.playerId)
  const yours = ranking.find((row) => row.playerId === guest.playerId)
  assert.equal(mine?.totalAsset, body.me.totalAsset)
  assert.equal(mine?.rank, body.me.rank)
  // 똑같이 거래한 두 사람과, 거래하지 않은 봇 둘은 각각 같은 순위다. 누가 이길지는 사건에 달렸다.
  assert.equal(mine?.rank, yours?.rank)
  assert.deepEqual(
    ranking.map((row) => row.rank),
    [1, 1, 3, 3],
  )
  assert.ok(ranking[0].totalAsset > ranking[2].totalAsset)

  // 돌아보기: 상태 조회에서 본 가격 기록과 같아야 하고, 마지막에는 보정이 없다.
  assert.equal((await get(`/${code}/review`)).status, 401)
  const review = await get(`/${code}/review`, token)
  assert.equal(review.status, 200)
  const { rounds } = review.body
  assert.deepEqual(
    rounds.map((row: { round: number }) => row.round),
    [1, 2, 3, 4, 5, 6],
  )
  for (const row of rounds) {
    assert.equal(row.title, titles[row.round - 1])
    assert.ok(row.explanation)
    assert.deepEqual(
      row.prices.map((price: { price: number }) => price.price),
      body.companies.map((company: { history: { price: number }[] }) => {
        return company.history[row.round].price
      }),
    )
    assert.equal(row.events.length, 4)
    const event = row.events.find((event: { playerId: number }) => event.playerId === host.playerId)
    assert.equal(event.isTrue, false)
    assert.ok(event.trueText && event.falseText && event.trueText !== event.falseText)
    assert.ok(event.effects.length > 0)
  }
  assert.ok(rounds.slice(0, 5).every((r: { breakingNews: unknown }) => r.breakingNews === null))
  const last = rounds[5]
  assert.equal(last.breakingNews.changeRate, -80)
  assert.equal(last.breakingNews.companyId, 1)
  assert.match(last.breakingNews.text, /화재/)
  const previous = rounds[4].prices[0].basePrice
  let rate = 0
  for (const event of last.events) {
    for (const effect of event.effects) if (effect.companyId === 1) rate += effect.changeRate
  }
  assert.equal(
    last.prices[0].basePrice,
    Math.round(Math.round((previous * (100 + rate)) / 100) / 5),
  )
  for (const price of rounds[5].prices) {
    assert.equal(price.correctionRate, 0)
    assert.equal(price.price, price.basePrice)
  }

  assert.equal((await post(`/${code}/rumor`, { isTrue: true }, token)).status, 409)
  assert.equal((await start(code, token)).status, 200)
  const again = (await getState(code, token)).body
  assert.equal(again.round, 1)
  // 새 판이 시작되면 돌아보기는 다시 막힌다.
  assert.equal((await get(`/${code}/review`, token)).status, 409)
  assert.equal(again.me.cash, 10000000)
  assert.equal(again.companies[0].price, 54000)
})

test('two people buying and then holding together increases overheating', { skip }, async (t) => {
  const host = await createRoom()
  const { code, token } = host
  const guest = (await post(`/${code}/players`, { nickname: '가' })).body
  await start(code, token)
  await stopBots(code)
  t.mock.method(Math, 'random', () => 0.9)
  // 악재가 나오면 과열되지 않으므로, 이번 사건의 영향을 없앤다.
  await pool.query(
    `UPDATE event_effects JOIN events ON events.id = event_id
     JOIN games ON games.id = game_id JOIN rooms ON rooms.id = room_id
     SET change_rate = 0 WHERE code = ?`,
    [code],
  )
  for (const person of [host, guest]) await post(`/${code}/rumor`, { isTrue: true }, person.token)
  for (const person of [host, guest]) {
    await post(`/${code}/ready`, { phase: 'CHECK' }, person.token)
  }
  const order = { companyId: 1, side: 'BUY', quantity: 50 }
  for (const person of [host, guest]) await post(`/${code}/trades`, order, person.token)
  for (const person of [host, guest]) await endTrade(code, person.token)
  // 100주 × 54,000원 = 540만 원, 순매수자 2명이므로 √5.4 × 2% ≈ 4.65% 오른다.
  const [company] = (await getState(code, token)).body.companies
  assert.equal(company.price, 56511)
  assert.equal(company.changeRate, 4.65)
  assert.equal(company.mood, 'HOT')

  for (const person of [host, guest])
    await post(`/${code}/ready`, { phase: 'RESULT' }, person.token)
  for (const person of [host, guest]) await post(`/${code}/rumor`, { isTrue: true }, person.token)
  for (const person of [host, guest]) {
    await post(`/${code}/ready`, { phase: 'CHECK' }, person.token)
  }
  for (const person of [host, guest]) await endTrade(code, person.token)
  // 추가 거래 없이 같은 100주를 보유하면 기준가 대비 √5.4 × 2% × 1.8 = 8.37%.
  const [held] = (await getState(code, token)).body.companies
  assert.equal(held.price, 58520)
  assert.equal(held.mood, 'HOT')
})

test('someone who joins after the game sees the room but has no assets', { skip }, async () => {
  const { code, token } = await startTrading()
  for (let i = 0; i < 40; i++) {
    const { body } = await getState(code, token)
    if (body.status === 'FINISHED') break
    await endPhase(code)
  }
  const late = await post(`/${code}/players`, { nickname: '늦음' })
  assert.equal(late.status, 201)
  const { body } = await getState(code, late.body.token)
  assert.equal(body.status, 'FINISHED')
  assert.equal(body.me, null)
  assert.equal(body.ranking.length, 4)
  assert.equal(body.players.length, 5)
})

test('bots trade by themselves once the rumors are out', { skip }, async () => {
  const { code, token } = await createRoom()
  await start(code, token)
  const readBots = async () => {
    const [bots] = await pool.query<RowDataPacket[]>(
      `SELECT cash, (SELECT COUNT(*) FROM trades WHERE game_player_id = game_players.id) AS trades,
              (SELECT COALESCE(SUM(quantity * avg_price), 0) FROM holdings
               WHERE game_player_id = game_players.id) AS invested
       FROM game_players JOIN players ON players.id = player_id
       JOIN rooms ON rooms.id = room_id WHERE code = ? AND is_bot`,
      [code],
    )
    return bots
  }
  await endPhase(code) // 정보 공유 끝
  await getState(code, token)
  assert.ok((await readBots()).every((bot) => bot.trades === 0))

  await endPhase(code) // 소문 확인 끝
  assert.equal((await getState(code, token)).body.phase, 'TRADE')
  const bots = await readBots()
  assert.ok(bots.some((bot) => bot.trades > 0))
  for (const bot of bots) {
    assert.ok(bot.cash >= 0)
    assert.equal(bot.cash + Number(bot.invested), 10000000)
  }
  // 상태를 다시 조회해도 또 거래하지 않는다.
  await getState(code, token)
  assert.deepEqual(await readBots(), bots)
})

test('many rooms can trade at the same moment', { skip }, async () => {
  const rooms = await Promise.all(Array.from({ length: 8 }, () => startTrading()))
  const results = await Promise.all(rooms.map(({ trade }) => trade(1, 'BUY', 1)))
  assert.deepEqual(
    results.map((result) => result.status),
    rooms.map(() => 201),
  )
})

test(
  'quick join fills public lobbies atomically and ignores private and playing rooms',
  { skip },
  async (t) => {
    const [open] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM rooms WHERE is_public AND status='LOBBY' AND EXISTS (SELECT 1 FROM players WHERE room_id=rooms.id AND NOT has_left AND NOT is_bot AND last_seen_at >= UTC_TIMESTAMP() - INTERVAL 2 MINUTE)",
    )
    if (open.length) return t.skip('사용 중인 공개 대기실이 있어 매칭 테스트를 건너뜁니다')
    const privateHost = await createRoom()
    assert.equal((await post('/quick', { nickname: '  ' })).status, 400)
    const match = async (nickname: string) => {
      const { status, body } = await post('/quick', { nickname })
      assert.equal(status, 201)
      assert.notEqual(body.code, privateHost.code)
      return body as { code: string; token: string; playerId: number }
    }
    const entrants = await Promise.all(Array.from({ length: 5 }, (_, i) => match('매칭' + i)))
    const rooms = [...new Set(entrants.map((p) => p.code))]
    assert.equal(rooms.length, 2)
    const groups = rooms
      .map((code) => entrants.filter((p) => p.code === code))
      .sort((a, b) => a.length - b.length)
    assert.deepEqual(
      groups.map((g) => g.length),
      [1, 4],
    )
    for (const group of groups) {
      const { code, token } = group[0]
      const { body } = await getState(code, token)
      assert.equal(body.isPublic, true)
      assert.equal(body.roundSeconds, 120)
      assert.deepEqual(
        body.players.map((p: { playerId: number }) => p.playerId).sort(),
        group.map((p) => p.playerId).sort(),
      )
      assert.equal(body.players.filter((p: { isHost: boolean }) => p.isHost).length, 1)
      codes.push(code)
    }
    const sole = groups[0][0]
    assert.equal((await start(sole.code, sole.token)).status, 200)
    const next = await match('다음')
    assert.ok(!rooms.includes(next.code))
    codes.push(next.code)
    await Promise.all([match('가'), match('나')])
    const [invite, quick] = await Promise.all([
      post('/' + next.code + '/players', { nickname: '초대' }),
      match('경합'),
    ])
    assert.equal((await getState(next.code, next.token)).body.players.length, 4)
    if (quick.code === next.code) assert.equal(invite.status, 409)
    else {
      assert.equal(invite.status, 201)
      codes.push(quick.code)
    }
    assert.equal((await getState(privateHost.code, privateHost.token)).body.players.length, 1)
  },
)
