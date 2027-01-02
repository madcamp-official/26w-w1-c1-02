import express, { type ErrorRequestHandler } from 'express'
import { ApiError } from './errors.ts'
import { createRoom, getState, joinRoom, leaveRoom, parseNickname } from './rooms.ts'

export const app = express()

app.use(express.json())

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

app.post('/api/rooms/:code/players', async (req, res) => {
  const nickname = parseNickname(req.body?.nickname)
  res.status(201).json(await joinRoom(req.params.code, nickname))
})

app.get('/api/rooms/:code/state', async (req, res) => {
  // 헤더는 "Bearer {token}" 모양이므로 뒤쪽 토큰만 꺼낸다.
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  res.json(await getState(req.params.code, token))
})

app.post('/api/rooms/:code/leave', async (req, res) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  res.json(await leaveRoom(req.params.code, token))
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
