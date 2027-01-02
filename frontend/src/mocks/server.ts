import { composeMessage, type ChatMessage } from '../../../backend/src/chatWords'
import { execute, initialPortfolio } from './market'
import type { Order, Portfolio } from '../game/market'
import { http, HttpResponse, getResponse } from 'msw'
import type { Plugin } from 'vite'
import type { RoomState, Screen, Player } from '../game/room'

import { cards } from './scenarios'
import { pickBots, sharesTruth, type Bot } from './bots'
import { assets, newMatch, settle, type Match } from './settlement'
type Member = Player & {
  bot?: Bot
  account: Portfolio
  finishedTrading: boolean
  resultReady: boolean
  token: string
  lastSeen: number
  shared: boolean | null
  checked: boolean
}
type Room = {
  isPublic: boolean
  players: Member[]
  screen: Screen
  since: number
  roundSeconds: 30 | 120
  nextId: number
  messages: (ChatMessage & { sentAt: number })[]
  match: Match
}
const rooms = new Map<string, Room>()
const seconds = { SHARE: 20, CHECK: 40, TRADE: 40, RESULT: 20 }
const fail = (status: number, message: string) => HttpResponse.json({ message }, { status })
function add(room: Room, nickname: string, bot?: Bot) {
  const player = {
    nickname,
    account: initialPortfolio(),
    finishedTrading: false,
    resultReady: false,
    shared: null,
    checked: false,
    bot,
    isBot: !!bot,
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
    if (idle)
      for (const p of room.players)
        if (!p.isBot && Date.now() - p.lastSeen >= 120000) p.hasLeft = true
    if (room.screen === 'LOBBY') room.players = room.players.filter((p) => !p.isBot && !p.hasLeft)
    const host = room.players.find((p) => !p.isBot && !p.hasLeft)
    if (!host) rooms.delete(code)
    else
      room.players.forEach((p) => {
        p.isHost = p === host
      })
  }
}
function beginRound(room: Room) {
  room.screen = 'SHARE'
  room.messages = []
  room.match.result = null
  room.players.forEach((p) => {
    p.checked = false
    p.finishedTrading = false
    p.resultReady = false
    p.account.tradeCount = 0
    p.shared = p.bot ? sharesTruth(p.bot) : p.hasLeft || !p.isConnected ? true : null
  })
}
function select(room: Room, screen: Screen) {
  if (screen !== 'CHECK') room.messages = []
  if (
    screen === 'LOBBY' ||
    room.screen === 'LOBBY' ||
    room.screen === 'FINISHED' ||
    (room.screen === 'RESULT' && screen !== 'FINISHED')
  ) {
    room.match = newMatch()
    room.players = room.players.filter((p) => !p.isBot && !p.hasLeft)
    room.players.forEach((p) => {
      p.account = initialPortfolio()
      p.isConnected = true
      p.lastSeen = Date.now()
    })
    if (screen === 'LOBBY') {
      room.screen = screen
      return
    }
    for (const bot of pickBots(room.players.map((p) => p.nickname))) add(room, bot, bot)
    if (screen !== 'SHARE') beginRound(room)
  }
  room.since = Date.now()
  if (screen === 'SHARE') beginRound(room)
  else {
    room.players.forEach((p) => {
      p.shared ??= true
      p.checked = false
      p.finishedTrading = false
    })
    if (screen === 'RESULT' || screen === 'FINISHED') {
      settle(room.match, room.players)
      while (screen === 'FINISHED' && room.match.round < 6) {
        room.match.round++
        beginRound(room)
        settle(room.match, room.players)
      }
    }
    room.screen = screen
  }
}

function ready(p: Member, screen: Screen) {
  return (
    p.isBot ||
    !p.isConnected ||
    (screen === 'SHARE'
      ? p.shared !== null
      : screen === 'TRADE'
        ? p.finishedTrading
        : screen === 'RESULT'
          ? p.resultReady
          : screen === 'CHECK' && p.checked)
  )
}
function duration(room: Room, phase: keyof typeof seconds) {
  return (seconds[phase] * room.roundSeconds) / 120
}
// Resolve deadlines on the server before accepting any write, even after a suspended tab resumes.
function advance(room: Room) {
  const now = Date.now()
  if (room.screen === 'LOBBY' || room.screen === 'FINISHED') return
  for (const p of room.players) {
    p.isConnected = !p.hasLeft && (p.isBot || now - p.lastSeen < 10000)
    if (!p.isConnected) p.shared ??= true
  }
  while (true) {
    const deadline = room.since + duration(room, room.screen) * 1000
    if (now < deadline && !room.players.every((p) => ready(p, room.screen))) break
    room.players.forEach((p) => {
      p.shared ??= true
    })
    if (room.screen === 'RESULT') {
      if (room.match.round === 6) {
        room.screen = 'FINISHED'
        break
      }
      room.match.round++
      beginRound(room)
    } else if (room.screen === 'TRADE') {
      settle(room.match, room.players)
      room.screen = 'RESULT'
    } else if (room.screen === 'SHARE') room.screen = 'CHECK'
    else {
      room.messages = []
      room.screen = 'TRADE'
    }
    room.since = Math.min(now, deadline)
  }
}
function state(room: Room, member: Member): RoomState {
  const playerId = member.playerId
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
  const base = { players, isPublic: room.isPublic, roundSeconds: room.roundSeconds }
  const screen = room.screen
  if (screen === 'LOBBY') return { ...base, status: screen, phase: null, me: null }
  const { stocks, ranking, round, result } = room.match
  const account = { ...member.account, playerId, totalAsset: assets(member, stocks) }
  if (screen === 'FINISHED')
    return {
      ...base,
      status: screen,
      phase: null,
      companies: stocks,
      ranking,
      me: ranking.some((r) => r.playerId === playerId) ? account : null,
    }
  const pair = cards(round, room.players.indexOf(member))
  const rumors =
    screen === 'SHARE'
      ? []
      : room.players.map((p, i) => {
          const card = cards(round, i)[p.shared === false ? 'false' : 'true']
          return { playerId: p.playerId, text: card.text, summary: card.summary }
        })
  // Chat order follows the PC design, independently of seat order.
  if (rumors.length >= 2) rumors.splice(0, 2, rumors[1], rumors[0])
  return {
    ...base,
    status: 'PLAYING',
    phase: screen,
    round,
    result,
    remainingSeconds: Math.max(
      0,
      duration(room, screen) - Math.floor((Date.now() - room.since) / 1000),
    ),
    readyCount: room.players.filter((p) => !p.hasLeft && ready(p, screen)).length,
    myClue: { true: pair.true, false: pair.false, sharedIsTrue: member.shared },
    rumors,
    ...(screen === 'CHECK' && {
      messages: room.messages.map(({ id, playerId, text }) => ({ id, playerId, text })),
    }),
    companies: stocks,
    me: {
      ...account,
      rank: ranking.find((row) => row.playerId === playerId)?.rank ?? 1,
      isReady: ready(member, screen),
    },
  }
}

async function entry(request: Request, code?: string, quick = false) {
  const body = (await request.json()) as { nickname?: string; roundSeconds?: number }
  const nickname = typeof body?.nickname === 'string' ? body.nickname.trim() : ''
  if (!nickname || Array.from(nickname).length > 10)
    return fail(400, '닉네임을 1~10자로 입력해 주세요.')
  cleanup()
  if (quick) {
    for (const [roomCode, room] of rooms) {
      if (room.isPublic && room.screen === 'LOBBY' && room.players.length < 4) {
        return HttpResponse.json({ code: roomCode, ...add(room, nickname) }, { status: 201 })
      }
    }
  }
  if (!code) {
    const roundSeconds = quick ? 120 : body.roundSeconds
    if (roundSeconds !== 120 && roundSeconds !== 30)
      return fail(400, '라운드 시간을 선택해 주세요.')
    do {
      code = crypto.randomUUID().slice(0, 6).toUpperCase()
    } while (rooms.has(code))
    const room: Room = {
      isPublic: quick,
      messages: [],
      match: newMatch(),
      players: [],
      screen: 'LOBBY',
      roundSeconds,
      nextId: 1,
      since: Date.now(),
    }
    rooms.set(code, room)
    return HttpResponse.json({ code, ...add(room, nickname) }, { status: 201 })
  }
  const room = rooms.get(code)
  if (!room) return fail(404, '방을 찾을 수 없어요. 코드를 확인해 주세요.')
  if (room.screen !== 'LOBBY' && room.screen !== 'FINISHED')
    return fail(409, '이미 게임이 시작됐어요.')
  const people = room.players.filter((p) => !p.isBot && !p.hasLeft)
  if (people.length >= 4) return fail(409, '방이 가득 찼어요.')
  return HttpResponse.json(add(room, nickname), { status: 201 })
}

const handlers = [
  http.post('*/api/rooms', ({ request }) => entry(request)),
  http.post('*/api/rooms/quick', ({ request }) => entry(request, undefined, true)),
  http.post('*/api/rooms/:code/players', ({ request, params }) =>
    entry(request, String(params.code)),
  ),
  http.all('*/api/rooms/:code/:action', async ({ request, params }) => {
    const body = request.body
      ? ((await request.json()) as Partial<Order> & {
          isTrue?: boolean
          phase?: string
          round?: number
          words?: unknown
        })
      : {}
    cleanup()
    const room = rooms.get(String(params.code))
    if (!room) return fail(404, '방을 찾을 수 없어요.')
    const me = room.players.find(
      (p) => !p.hasLeft && !p.isBot && request.headers.get('authorization') === 'Bearer ' + p.token,
    )
    if (!me) return fail(401, '참가 정보가 없어요.')
    advance(room)
    me.lastSeen = Date.now()
    me.isConnected = true
    if (request.method === 'GET' && params.action === 'state')
      return HttpResponse.json(state(room, me))
    if (request.method === 'GET' && params.action === 'review') {
      if (room.screen !== 'FINISHED') return fail(409, '게임이 아직 끝나지 않았어요.')
      if (!room.match.ranking.some((p) => p.playerId === me.playerId))
        return fail(403, '이번 판의 참가자만 볼 수 있어요.')
      return HttpResponse.json({ rounds: room.match.rounds })
    }
    if (request.method !== 'POST') return fail(405, '지원하지 않는 요청이에요.')
    if (params.action === 'leave') {
      me.hasLeft = true
      me.isHost = false
      advance(room)
      cleanup()
      return HttpResponse.json({ hasLeft: true })
    }
    if (params.action === 'chat') {
      if (room.screen !== 'CHECK' || body.round !== room.match.round || me.checked)
        return fail(409, '지금은 채팅할 수 없어요')
      const text = composeMessage(
        body.words,
        room.match.stocks.map((c) => c.name),
        room.players.map((p) => p.nickname),
      )
      if (!text) return fail(400, '목록에 있는 단어를 골라 주세요')
      const sentAt = Date.now()
      if (room.messages.some((m) => m.playerId === me.playerId && sentAt - m.sentAt < 1000))
        return fail(429, '잠시 후 다시 보내 주세요')
      room.messages.push({ id: room.messages.length + 1, playerId: me.playerId, text, sentAt })
      return HttpResponse.json({ sent: true }, { status: 201 })
    }
    if (params.action === 'rumor') {
      if (typeof body?.isTrue !== 'boolean') return fail(400, '카드를 선택해 주세요.')
      if (room.screen !== 'SHARE' || me.shared !== null)
        return fail(409, '이미 공유했거나 정보 공유가 끝났어요.')
      me.shared = body.isTrue
      advance(room)
      return HttpResponse.json({ isTrue: me.shared, isReady: true })
    }
    if (params.action === 'trades') {
      if (room.screen !== 'TRADE' || me.finishedTrading) return fail(409, '거래가 종료됐어요.')
      return execute(me.account, body ?? {}, room.match.stocks)
    }
    if (params.action === 'ready') {
      if (body?.phase === 'RESULT') {
        if (room.screen !== 'RESULT' || me.resultReady)
          return fail(409, '이미 결과 확인이 끝났어요.')
        me.resultReady = true
        advance(room)
        return HttpResponse.json({ isReady: true })
      }
      if (body?.phase === 'TRADE') {
        if (room.screen !== 'TRADE' || me.finishedTrading) return fail(409, '거래가 종료됐어요.')
        me.finishedTrading = true
        advance(room)
        return HttpResponse.json({ isReady: true })
      }
      if (body?.phase !== 'CHECK' || room.screen !== 'CHECK' || me.checked)
        return fail(409, '이미 완료했거나 소문 확인이 끝났어요.')
      me.checked = true
      advance(room)
      return HttpResponse.json({ isReady: true })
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
