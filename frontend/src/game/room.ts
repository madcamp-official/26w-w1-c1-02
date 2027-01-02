import { queryOptions } from '@tanstack/react-query'
import { request } from '../shared/api/request'

export type Session = { code: string; playerId: string; token: string }
export const screens = {
  LOBBY: '대기실',
  SHARE: '정보 공유',
  CHECK: '소문 확인',
  TRADE: '거래',
  RESULT: '라운드 결과',
  FINISHED: '최종 순위',
}
export type Screen = keyof typeof screens
export type Phase = Exclude<Screen, 'LOBBY' | 'FINISHED'>
export type RoomState = {
  players: { nickname: string; isBot: boolean; hasLeft: boolean }[]
  me: { totalAsset: number } | null
} & (
  | { status: 'LOBBY' | 'FINISHED'; phase: null }
  | { status: 'PLAYING'; phase: Phase; round: number; remainingSeconds: number }
)

export function roomQuery({ code, playerId, token }: Session) {
  return queryOptions({
    queryKey: ['room', code, playerId],
    queryFn: ({ signal }) =>
      request<RoomState>('rooms/' + encodeURIComponent(code) + '/state', { token, signal }),
    refetchInterval: 1000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    retry: false,
    gcTime: 0,
  })
}
