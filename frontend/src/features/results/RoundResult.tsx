import { useMutation, useQueryClient } from '@tanstack/react-query'
import { signed, won } from '../../game/market'
import { percent, spotlight } from '../../game/results'
import { roomQuery, type Playing, type Session } from '../../game/room'
import { request } from '../../shared/api/request'
import { errorMessage } from '../lobby/api'
import { Events } from './Events'
import { tone } from './tone'
import s from './Results.module.css'

export function Announcement({ state }: { state: Playing }) {
  const star = spotlight(state.result?.profits ?? [])
  if (!star) return null
  const name = state.players.find((p) => p.playerId === star.playerId)?.nickname
  const count = star.profit > 0 ? [5, 9, 3] : [1, 2]
  return (
    <div data-phase-intro="" className={s.announcement} role="status">
      {[0, 1].map((side) => (
        <div className={s.stacks} key={side} aria-hidden="true">
          {count.map((n) => (
            <div key={n}>
              {Array.from({ length: n }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          ))}
        </div>
      ))}
      <div>
        <b>{name}</b>
        <strong>{signed(star.profit)}</strong>
      </div>
    </div>
  )
}
export function RoundResult({
  state,
  session,
  locked,
}: {
  state: Playing
  session: Session
  locked: boolean
}) {
  const client = useQueryClient()
  const ready = useMutation({
    mutationFn: () =>
      request('rooms/' + session.code + '/ready', {
        method: 'POST',
        token: session.token,
        body: { phase: 'RESULT' },
      }),
    onSettled: () => client.invalidateQueries({ queryKey: roomQuery(session).queryKey }),
  })
  const { result, me, players, companies } = state
  if (!result) return <p role="status">정산 중이에요.</p>
  const profit = result.profits.find((p) => p.playerId === me.playerId)?.profit ?? 0
  const holdings = me.holdings
    .filter((h) => h.quantity > 0)
    .map((h) => companies.find((c) => c.companyId === h.companyId)?.name + ' ' + h.quantity + '주')
  return (
    <div className={s.round}>
      <h1 className={s.hidden}>라운드 결과</h1>
      <div className={s.panel}>
        <Events events={result.events} players={players} companies={companies} me={me.playerId} />
        <div className={s.stats}>
          <section>
            <h2>이번 라운드 내 손익</h2>
            <strong className={tone(profit)}>{signed(profit)}</strong>
            <p>{holdings.length ? holdings.join(' · ') + ' 보유' : '보유 주식 없음'}</p>
          </section>
          <section>
            <h2>참가자별 손익</h2>
            {[...result.profits]
              .sort((a, b) => b.profit - a.profit)
              .map((p) => (
                <div key={p.playerId}>
                  <span>
                    {players.find((player) => player.playerId === p.playerId)?.nickname}
                    {p.playerId === me.playerId ? ' (나)' : ''}
                  </span>
                  <b className={tone(p.profit)}>{signed(p.profit)}</b>
                </div>
              ))}
          </section>
          <section>
            <h2>
              종목별 시세 <small>이전 거래가 대비</small>
            </h2>
            {companies.map((c) => (
              <div key={c.companyId}>
                <span>
                  {c.name}
                  {c.mood === 'HOT' ? ' 🔥' : c.mood === 'COLD' ? ' 🧊' : ''}
                </span>
                {won(c.price)}
                <b className={tone(c.changeRate ?? 0)}>
                  {c.changeRate === null ? '—' : percent(c.changeRate)}
                </b>
              </div>
            ))}
          </section>
        </div>
      </div>
      <footer className={s.footer}>
        <span role="status">
          {state.readyCount} / {players.filter((p) => !p.hasLeft).length}명 완료
        </span>
        {ready.error && <span role="alert">{errorMessage(ready.error)}</span>}
        {me.isReady || ready.isSuccess ? (
          <strong>결과 확인 완료</strong>
        ) : (
          <button disabled={locked || ready.isPending} onClick={() => ready.mutate()}>
            {state.round === 6 ? '최종 순위 보기' : '다음 라운드'} <span aria-hidden="true">→</span>
          </button>
        )}
      </footer>
    </div>
  )
}
