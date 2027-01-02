import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import test, { after } from 'node:test'
import { app } from './app.ts'
import { makeRoomCode, parseNickname } from './rooms.ts'

// DB 없이도 돌아가도록, DB에 닿기 전까지만 검사한다.
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
after(() => server.close())
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

test('GET /api/health returns the API status', async () => {
  const res = await fetch(`${baseUrl}/api/health`)
  assert.deepEqual(await res.json(), { status: 'ok' })
})

test('unknown paths return 404 with a message', async () => {
  const res = await fetch(`${baseUrl}/api/missing`)
  assert.equal(res.status, 404)
  assert.deepEqual(await res.json(), { message: '없는 주소예요' })
})

test('POST /api/rooms rejects invalid input with 400 and a message', async () => {
  for (const body of [
    '',
    '{잘못된 JSON',
    '{"roundSeconds":120}',
    '{"nickname":"   ","roundSeconds":120}',
    '{"nickname":"가나다라마바사아자차카","roundSeconds":120}',
    '{"nickname":"지민","roundSeconds":60}',
    '{"nickname":"지민","roundSeconds":"120"}',
  ]) {
    const res = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    assert.equal(res.status, 400, body)
    assert.equal(typeof (await res.json()).message, 'string')
  }
})

test('nickname is trimmed and can have 10 characters', () => {
  assert.equal(parseNickname(' 가나다라마바사아자차 '), '가나다라마바사아자차')
})

test('room code has 6 characters without confusing letters', () => {
  assert.match(makeRoomCode(), /^[2-9A-HJ-NP-Z]{6}$/)
})
