import { useLayoutEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { signed, won } from '../../game/market'
import { percent, spotlight } from '../../game/results'
import { roomQuery, type Playing, type Session } from '../../game/room'
import { request } from '../../shared/api/request'
import { errorMessage } from '../lobby/api'
import { Events } from './Events'
import { tone } from './tone'
import s from './Results.module.css'
import banknotes from './banknotes.svg'
import coins from './coins.svg'

// Back, middle and front piles on each side, in the original SVG paint order.
const piles = [5, 4, 1, 6, 3, 2]
function Money({ gain }: { gain: boolean }) {
  return (
    <div className={s.money} aria-hidden="true">
      {!gain && <img src={coins} alt="" />}
      <svg viewBox="0 0 1440 900" fill="none">
        {piles.map((count, pile) => (
          <g key={pile}>
            <use className={s.shadow} href={banknotes + '#shadow-' + pile} />
            {Array.from({ length: count }, (_, layer) => {
              const step = gain ? layer : count - 1 - layer
              const delay = (pile % 3) * 68 + (pile < 3 ? 0 : 42) + step * 104
              return (
                <use
                  key={layer}
                  href={banknotes + '#bundle-' + pile + '-' + layer}
                  style={{ animationDelay: delay + 'ms' }}
                />
              )
            })}
          </g>
        ))}
      </svg>
    </div>
  )
}

const currency = new Intl.NumberFormat('ko-KR')
function Counter({ profit }: { profit: number }) {
  const counter = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const node = counter.current!
    const start = performance.now()
    let frame: number
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 950))
      const value = Math.round(Math.abs(profit) * (1 - (1 - t) ** 3))
      node.textContent = (value === 0 ? '' : profit > 0 ? '+' : '−') + currency.format(value) + '원'
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [profit])
  return (
    <span ref={counter} aria-hidden="true">
      0원
    </span>
  )
}

// Preserve the Figma sizes unless the actual glyphs reach the artwork.
function AnnouncementText({ name, profit }: { name: string; profit: number }) {
  const amount = signed(profit).replace('-', '−')
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = ref.current!
    const fit = () => {
      for (const line of box.querySelectorAll('b, strong')) {
        const text = line as HTMLElement
        text.style.removeProperty('font-size')
        if (text.offsetWidth > box.clientWidth) {
          const size = parseFloat(getComputedStyle(text).fontSize)
          text.style.fontSize = (size * box.clientWidth) / text.offsetWidth + 'px'
        }
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [name, amount])
  return (
    <div className={s.callout} ref={ref}>
      <b>{name}</b>
      <strong>
        <span className={s.measure}>{amount}</span>
        <Counter profit={profit} />
      </strong>
    </div>
  )
}
export function Announcement({ state }: { state: Playing }) {
  const star = spotlight(state.result?.profits ?? [])
  if (!star) return null
  const name = state.players.find((p) => p.playerId === star.playerId)?.nickname

  return (
    <div data-phase-intro="" className={s.announcement} data-gain={star.profit > 0} role="status">
      <Money gain={star.profit > 0} />
      <AnnouncementText name={name ?? '참가자'} profit={star.profit} />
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
  const [showStats, setShowStats] = useState(false)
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
      <div className={s.panel} data-stats={showStats}>
        <div className={s.sections} role="group" aria-label="라운드 결과 보기">
          <button aria-pressed={!showStats} onClick={() => setShowStats(false)}>
            실제 사건
          </button>
          <button aria-pressed={showStats} onClick={() => setShowStats(true)}>
            손익과 시세
          </button>
        </div>
        <Events
          breakingNews={result.breakingNews}
          events={result.events}
          players={players}
          companies={companies}
          me={me.playerId}
        />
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
