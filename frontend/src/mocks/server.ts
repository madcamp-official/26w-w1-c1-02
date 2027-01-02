import { http, HttpResponse, getResponse } from 'msw'
import type { Plugin } from 'vite'
import type { RoomState, Screen, Player } from '../game/room'

type Member = Player & { token: string; lastSeen: number }
type Room = {
  players: Member[]
  screen: Screen
  since: number
  roundSeconds: 30 | 120
  nextId: number
  lastParticipantId?: number
}
const rooms = new Map<string, Room>()
const seconds = { SHARE: 16, CHECK: 28, TRADE: 10, RESULT: 18 }
const fail = (status: number, message: string) => HttpResponse.json({ message }, { status })
function add(room: Room, nickname: string, isBot = false) {
  const player = {
    nickname,
    isBot,
    playerId: room.nextId++,
    isHost: room.players.length === 0,
    hasLeft: false,
    isConnected: true,
    token: crypto.randomUUID(),
    lastSeen: Date.now(),
  }
  room.players.push(player)
  return { playerId: player.playerId, token: player.token }
}
function cleanup() {
  for (const [code, room] of rooms) {
    const idle = room.screen === 'LOBBY' || room.screen === 'FINISHED'
    room.players = room.players.filter(
      (p) => p.isBot || Date.now() - p.lastSeen < (idle ? 120000 : 3600000),
    )
    const host = room.players.find((p) => !p.isBot)
    if (!host) rooms.delete(code)
    else host.isHost = true
  }
}
function select(room: Room, screen: Screen) {
  if (screen === 'FINISHED') room.lastParticipantId = room.nextId - 1
  room.screen = screen
  room.since = Date.now()
  room.players = room.players.filter((p) => !p.isBot)
  if (screen !== 'LOBBY')
    while (room.players.length < 4) add(room, '봇 ' + (room.players.length + 1), true)
}

function state(room: Room, playerId: number): RoomState {
  const players = room.players.map(
    ({ nickname, playerId, isHost, isBot, isConnected, hasLeft }) => ({
      nickname,
      playerId,
      isHost,
      isBot,
      isConnected,
      hasLeft,
    }),
  )
  const base = { players, roundSeconds: room.roundSeconds }
  const screen = room.screen
  if (screen === 'LOBBY') return { ...base, status: screen, phase: null, me: null }
  if (screen === 'FINISHED')
    return {
      ...base,
      status: screen,
      phase: null,
      me: playerId > (room.lastParticipantId ?? 0) ? null : { playerId, totalAsset: 12348000 },
    }
  return {
    ...base,
    status: 'PLAYING',
    phase: screen,
    round: 1,
    remainingSeconds: Math.max(0, seconds[screen] - Math.floor((Date.now() - room.since) / 1000)),
    me: { playerId, totalAsset: screen === 'RESULT' ? 10182400 : 10000000 },
  }
}

async function entry(request: Request, code?: string) {
  const body = (await request.json()) as { nickname?: string; roundSeconds?: number }
  const nickname = typeof body?.nickname === 'string' ? body.nickname.trim() : ''
  if (!nickname || Array.from(nickname).length > 10)
    return fail(400, '닉네임을 1~10자로 입력해 주세요.')
  cleanup()
  if (!code) {
    const { roundSeconds } = body
    if (roundSeconds !== 120 && roundSeconds !== 30)
      return fail(400, '라운드 시간을 선택해 주세요.')
    do {
      code = crypto.randomUUID().slice(0, 6).toUpperCase()
    } while (rooms.has(code))
    const room: Room = { players: [], screen: 'LOBBY', roundSeconds, nextId: 1, since: Date.now() }
    rooms.set(code, room)
    return HttpResponse.json({ code, ...add(room, nickname) }, { status: 201 })
  }
  const room = rooms.get(code)
  if (!room) return fail(404, '방을 찾을 수 없어요. 코드를 확인해 주세요.')
  if (room.screen !== 'LOBBY' && room.screen !== 'FINISHED')
    return fail(409, '이미 게임이 시작됐어요.')
  const people = room.players.filter((p) => !p.isBot)
  if (people.length >= 4) return fail(409, '방이 가득 찼어요.')
  room.players = people
  return HttpResponse.json(add(room, nickname), { status: 201 })
}

const handlers = [
  http.post('*/api/rooms', ({ request }) => entry(request)),
  http.post('*/api/rooms/:code/players', ({ request, params }) =>
    entry(request, String(params.code)),
  ),
  http.all('*/api/rooms/:code/:action', ({ request, params }) => {
    cleanup()
    const room = rooms.get(String(params.code))
    if (!room) return fail(404, '방을 찾을 수 없어요.')
    const me = room.players.find(
      (p) => !p.isBot && request.headers.get('authorization') === 'Bearer ' + p.token,
    )
    if (!me) return fail(401, '참가 정보가 없어요.')
    me.lastSeen = Date.now()
    if (request.method === 'GET' && params.action === 'state')
      return HttpResponse.json(state(room, me.playerId))
    if (request.method !== 'POST') return fail(405, '지원하지 않는 요청이에요.')
    if (params.action === 'leave') {
      room.players = room.players.filter((p) => p !== me)
      cleanup()
      return HttpResponse.json({ ok: true })
    }
    if (!me.isHost) return fail(403, '방장만 시작할 수 있어요.')
    if (params.action === 'start') {
      if (!['LOBBY', 'FINISHED'].includes(room.screen)) return fail(409, '이미 게임이 시작됐어요.')
      select(room, 'SHARE')
      return HttpResponse.json({ status: 'PLAYING' })
    }
    const next = new URL(request.url).searchParams.get('screen')
    if (
      params.action === 'preview' &&
      next &&
      ['LOBBY', ...Object.keys(seconds), 'FINISHED'].includes(next)
    ) {
      select(room, next as Screen)
      return new HttpResponse(null, { status: 204 })
    }
    return fail(404, '지원하지 않는 요청이에요.')
  }),
]

// Run MSW once in Vite so independent tabs and browser contexts share the same seats.
export function roomMocks(): Plugin {
  return {
    name: 'room-mocks',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/rooms')) return next()
        try {
          let body = ''
          for await (const chunk of req) {
            body += chunk
            if (body.length > 4096) {
              res.writeHead(413).end()
              return
            }
          }
          const headers = new Headers()
          if (req.headers.authorization) headers.set('Authorization', req.headers.authorization)
          const response = await getResponse(
            handlers,
            new Request('http://localhost' + req.url, {
              method: req.method,
              headers,
              body: body || undefined,
            }),
          )
          if (!response) return next()
          res.writeHead(response.status, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          })
          res.end(await response.text())
        } catch {
          res.writeHead(400).end(JSON.stringify({ message: '요청을 확인해 주세요.' }))
        }
      })
    },
  }
}
