import { afterEach, expect, it, vi } from 'vitest'
import { request } from './request'
afterEach(() => {
  vi.unstubAllGlobals()
})
it('전송할 때 토큰과 취소 신호를 전달하고 false를 보존한다', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetch)
  const { signal } = new AbortController()
  await request('rooms/F7K2W9/rumor', {
    method: 'POST',
    token: 'demo',
    signal,
    body: { isTrue: false },
  })
  const [path, options] = fetch.mock.calls[0]
  expect(path).toBe('/api/rooms/F7K2W9/rumor')
  expect(options.signal).toBe(signal)
  expect(options.headers.get('Authorization')).toBe('Bearer demo')
  expect(options.body).toBe('{"isTrue":false}')
})
it('서버 오류 메시지와 상태를 유지한다', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ message: '이미 종료된 단계예요.' }, { status: 409 }),
  )
  await expect(request('rooms/F7K2W9/state')).rejects.toMatchObject({
    status: 409,
    message: '이미 종료된 단계예요.',
  })
})
