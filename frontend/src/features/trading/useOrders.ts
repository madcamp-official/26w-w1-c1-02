import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { roomQuery, type Session, type Playing } from '../../game/room'
import { applyFill, type Fill, type Order } from '../../game/market'
import { request } from '../../shared/api/request'
import { playSound } from '../../shared/sound'

export function useOrders(session: Session, state: Playing) {
  const client = useQueryClient()
  const { queryKey } = roomQuery(session)
  const path = 'rooms/' + session.code
  const busy = useRef(false)
  // A fill can arrive through the order response or the next room poll.
  const heardTrades = useRef(state.me.tradeCount)
  useEffect(() => {
    if (state.me.tradeCount > heardTrades.current) {
      heardTrades.current = state.me.tradeCount
      void playSound('cash')
    }
  }, [state.me.tradeCount])

  const mutation = useMutation({
    retry: false,
    mutationFn: async (order: Order | null) => {
      const options = { method: 'POST', token: session.token } as const
      if (!order) {
        await request(path + '/ready', { ...options, body: { phase: 'TRADE' } })
        return null
      }
      return request<Fill>(path + '/trades', { ...options, body: order })
    },
    onSuccess: async (fill) => {
      const before = client.getQueryData(queryKey)
      if (before?.status !== 'PLAYING' || before.phase !== 'TRADE' || before.round !== state.round)
        return
      await client.cancelQueries({ queryKey })
      client.setQueryData(queryKey, (current) => {
        if (
          current?.status !== 'PLAYING' ||
          current.phase !== 'TRADE' ||
          current.round !== state.round ||
          current.me.playerId !== session.playerId
        )
          return current
        if (!fill) return { ...current, me: { ...current.me, isReady: true } }
        if (current.me.tradeCount >= fill.tradeCount) return current
        return { ...current, me: { ...current.me, ...applyFill(current.me, fill) } }
      })
    },
    onSettled: async () => {
      // Re-read after an ambiguous response. Never resubmit a potentially filled trade.
      await client.invalidateQueries({ queryKey })
      busy.current = false
    },
  })
  function send(order: Order | null) {
    if (busy.current || mutation.isPending || state.me.isReady) return

    busy.current = true
    mutation.mutate(order)
  }
  return { mutation, send }
}
