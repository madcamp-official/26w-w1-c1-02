import assert from 'node:assert/strict'
import test from 'node:test'
import { route } from './app.ts'

test('GET /api/health returns the API status', () => {
  for (const url of ['/api/health', '/api/health?check=1']) {
    assert.deepEqual(route('GET', url), { status: 200, body: { status: 'ok' } })
  }
})

test('unknown paths and methods do not match the health endpoint', () => {
  assert.equal(route('GET', '/api/missing').status, 404)
  assert.equal(route('POST', '/api/health').status, 404)
})
