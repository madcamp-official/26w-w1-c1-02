import express, { type ErrorRequestHandler, type Request } from 'express'
import { sendChat } from './chat.ts'
import { ApiError } from './errors.ts'
import { startGame } from './games.ts'
import { completePhase, shareRumor } from './phases.ts'
import { getReview } from './review.ts'
import { createRoom, joinRoom, leaveRoom, parseNickname, quickJoin } from './rooms.ts'
import { getState } from './state.ts'
import { trade } from './trades.ts'

export const app = express()

app.use(express.json())

// 헤더는 "Bearer {token}" 모양이므로 뒤쪽 토큰만 꺼낸다.
function readToken(req: Request) {
  return req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.post('/api/rooms', async (req, res) => {
  const nickname = parseNickname(req.body?.nickname)
  const roundSeconds = req.body.roundSeconds
  if (roundSeconds !== 120 && roundSeconds !== 30) {
    throw new ApiError(400, '라운드 시간은 120초 또는 30초만 고를 수 있어요')
  }
  res.status(201).json(await createRoom(nickname, roundSeconds))
})

app.post('/api/rooms/quick', async (req, res) => {
  res.status(201).json(await quickJoin(parseNickname(req.body?.nickname)))
})

app.post('/api/rooms/:code/players', async (req, res) => {
  const nickname = parseNickname(req.body?.nickname)
  res.status(201).json(await joinRoom(req.params.code, nickname))
})

app.post('/api/rooms/:code/start', async (req, res) => {
  res.json(await startGame(req.params.code, readToken(req)))
})

app.get('/api/rooms/:code/state', async (req, res) => {
  res.json(await getState(req.params.code, readToken(req)))
})

app.post('/api/rooms/:code/rumor', async (req, res) => {
  const isTrue = req.body?.isTrue
  if (typeof isTrue !== 'boolean') throw new ApiError(400, '진실이나 거짓을 골라 주세요')
  res.json(await shareRumor(req.params.code, readToken(req), isTrue))
})

app.post('/api/rooms/:code/chat', async (req, res) => {
  res
    .status(201)
    .json(await sendChat(req.params.code, readToken(req), req.body?.round, req.body?.words))
})

app.post('/api/rooms/:code/trades', async (req, res) => {
  const { companyId, side, quantity } = req.body ?? {}
  if (side !== 'BUY' && side !== 'SELL') throw new ApiError(400, '매수나 매도를 골라 주세요')
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new ApiError(400, '수량은 1 이상의 정수로 입력해 주세요')
  }
  if (!Number.isSafeInteger(companyId)) throw new ApiError(400, '회사를 골라 주세요')
  const order = { companyId, side, quantity }
  res.status(201).json(await trade(req.params.code, readToken(req), order))
})

app.post('/api/rooms/:code/ready', async (req, res) => {
  const phase = req.body?.phase
  if (!['CHECK', 'TRADE', 'RESULT'].includes(phase)) {
    throw new ApiError(400, '완료할 단계가 잘못됐어요')
  }
  res.json(await completePhase(req.params.code, readToken(req), phase))
})

app.get('/api/rooms/:code/review', async (req, res) => {
  res.json(await getReview(req.params.code, readToken(req)))
})

app.post('/api/rooms/:code/leave', async (req, res) => {
  res.json(await leaveRoom(req.params.code, readToken(req)))
})

app.use(() => {
  throw new ApiError(404, '없는 주소예요')
})

// 위에서 던진 에러는 모두 여기로 모인다. Express는 인자가 4개인 함수를 에러 처리기로 본다.
const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  const status = error.status ?? 500
  if (status >= 500) console.error(error)
  const fallback = status < 500 ? '요청 형식이 잘못됐어요' : '잠시 후 다시 시도해 주세요'
  res.status(status).json({ message: error instanceof ApiError ? error.message : fallback })
}
app.use(handleError)
