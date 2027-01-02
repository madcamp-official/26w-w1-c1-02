import type { ChatMessage } from '../../../backend/src/chatWords'
import type { Rank, Result } from './results'
import type { Company, Portfolio } from './market'
import { queryOptions } from '@tanstack/react-query'
import { request } from '../shared/api/request'

export type Session = { code: string; playerId: number; token: string }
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
export type Player = {
  playerId: number
  nickname: string
  isHost: boolean
  isConnected: boolean
  isBot: boolean
  hasLeft: boolean
}
export type Card = { title: string; subtitle: string; text: string }
export type Clue = { true: Card; false: Card; sharedIsTrue: boolean | null }
export type Rumor = { playerId: number; text: string; summary: string }
type Base = { isPublic: boolean; roundSeconds: 30 | 120; players: Player[] }
type Me = { playerId: number; totalAsset: number }
export type Playing = Base & {
  status: 'PLAYING'
  phase: Phase
  round: number
  roundTitle?: string | null
  remainingSeconds: number
  companies: Company[]
  me: Me & Portfolio & { isReady: boolean; rank?: number }
  result: Result | null
  readyCount: number
  myClue: Clue
  rumors: Rumor[]
  messages?: ChatMessage[]
}
export type Finished = Base & {
  status: 'FINISHED'
  phase: null
  me: (Me & Portfolio) | null
  companies: Company[]
  ranking: Rank[]
}
export type RoomState =
  | Finished
  | Playing
  | (Base & { status: 'LOBBY'; phase: null; me: Me | null })

export function roomQuery({ code, playerId, token }: Session) {
  return queryOptions({
    queryKey: ['room', code, playerId],
    queryFn: ({ signal }) =>
      request<RoomState>('rooms/' + encodeURIComponent(code) + '/state', { token, signal }),
    refetchInterval: 1000,
    networkMode: 'always',
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    retry: false,
    gcTime: 0,
  })
}
