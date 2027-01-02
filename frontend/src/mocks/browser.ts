import { http, HttpResponse } from 'msw'
import { setupWorker } from 'msw/browser'
import type { RoomState, Screen, Session } from '../game/room'

export const session: Session = { code: 'F7K2W9', playerId: '1', token: 'mock-host' }
let current: Screen = 'LOBBY'
let since = Date.now()
export function selectScreen(screen: Screen) {
  current = screen
  since = Date.now()
}

function snapshot(screen: Screen): RoomState {
  const players = ['지민', '여우', '고래'].map((nickname) => ({
    nickname,
    isBot: false,
    hasLeft: false,
  }))
  if (screen === 'LOBBY') return { status: screen, phase: null, players, me: null }
  players.push({ nickname: '불개미', isBot: true, hasLeft: false })
  if (screen === 'FINISHED')
    return { status: screen, phase: null, players, me: { totalAsset: 12348000 } }
  const seconds = { SHARE: 16, CHECK: 28, TRADE: 10, RESULT: 18 }
  return {
    status: 'PLAYING',
    phase: screen,
    players,
    round: 1,
    remainingSeconds: Math.max(0, seconds[screen] - Math.floor((Date.now() - since) / 1000)),
    me: { totalAsset: screen === 'RESULT' ? 10182400 : 10000000 },
  }
}

export const worker = setupWorker(
  http.get('/api/rooms/:code/state', ({ params, request }) => {
    if (request.headers.get('Authorization') !== 'Bearer ' + session.token)
      return HttpResponse.json({ message: '인증이 필요해요.' }, { status: 401 })
    if (params.code !== session.code)
      return HttpResponse.json({ message: '방을 찾을 수 없어요.' }, { status: 404 })
    return HttpResponse.json(snapshot(current))
  }),
)
