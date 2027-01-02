import type { Session } from '../../game/room'
import { ApiError, request } from '../../shared/api/request'

type Entry = { nickname: string } & ({ code: string } | { quick: boolean })
export async function enterRoom(entry: Entry): Promise<Session> {
  if ('code' in entry) {
    const { code, nickname } = entry
    const participant = await request<Omit<Session, 'code'>>('rooms/' + code + '/players', {
      method: 'POST',
      body: { nickname },
    })
    return { ...participant, code }
  }
  const { nickname, quick } = entry
  return request<Session>(quick ? 'rooms/quick' : 'rooms', {
    method: 'POST',
    body: quick ? { nickname } : { nickname, roundSeconds: 120 },
  })
}

export function roomAction({ token, code }: Session, action: 'start' | 'leave') {
  return request('rooms/' + code + '/' + action, { method: 'POST', token })
}
export function errorMessage(error: unknown) {
  return error instanceof ApiError && error.status < 500
    ? error.message
    : '연결을 확인하고 잠시 후 다시 시도해 주세요.'
}
