import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { quote, won } from '../../game/market'
import { percent } from '../../game/results'
import type { Finished } from '../../game/room'
import { PriceChart } from '../../shared/ui/PriceChart'
import { tone } from './tone'
import s from './Ranking.module.css'
import common from './Results.module.css'

function Crown() {
  return (
    <svg className={s.crown} viewBox="0 0 132 96" fill="#ffe490" aria-hidden="true">
      <path d="M9 25 37 45 66 9 95 45 123 25 109 75H23Z" />
      <path fill="#f1b63d" d="M9 25 52 67 80 67 123 25 109 75H23Z" />
      <path fill="#f6c34d" d="M66 9 84 63 48 63Z" />
      <path fill="#e14c41" d="M66 37 75 50 66 63 57 50Z" />
      <rect x="22" y="79" width="88" height="11" rx="5" />
      <circle cx="9" cy="24" r="7" />
      <circle cx="123" cy="24" r="7" />
      <circle cx="66" cy="9" r="8" />
    </svg>
  )
}
export function Ranking({
  state,
  review,
  wait,
}: {
  state: Finished
  review: () => void
  wait: () => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState(0)
  const { me, ranking, players, companies } = state
  const rows = [...ranking].sort((a, b) => a.rank - b.rank)
  const name = (id: number) => players.find((p) => p.playerId === id)?.nickname ?? '참가자'
  const winners = rows.filter((p) => p.rank === 1)
  const winner = winners[0]
  const title = winners.map((p) => name(p.playerId)).join(' · ')
  const company = companies[selected]
  const points = useMemo(() => (company ? quote(company).points : []), [company])
  if (!me || !winner) return null
  return (
    <div className={s.final}>
      <h1 className={common.hidden}>최종 순위</h1>
      <div className={s.hero}>
        <div className={s.rays} />
        <div className={s.confetti} aria-hidden="true">
          {Array.from({ length: 40 }, (_, i) => (
            <i
              key={i}
              style={
                {
                  left: (i % 2 ? 70 : 1) + ((i * 17) % 29) + '%',
                  top: 13 + ((i * 31) % 76) + '%',
                  '--drift': ((i * 67) % 210) - 105 + 'px',
                  '--turn': (i % 2 ? 1 : -1) * (440 + ((i * 47) % 620)) + 'deg',
                  '--flight': 1600 + ((i * 107) % 1100) + 'ms',
                  '--delay': ((i * 73) % 320) + 'ms',
                  transform: 'rotate(' + i * 43 + 'deg)',
                } as CSSProperties
              }
            />
          ))}
        </div>
        <Crown />
        <div className={s.name} data-long={title.length > 7} data-wide={title.length > 15}>
          {[0, 1].map((side) => (
            <svg key={side} viewBox="0 0 72 104" aria-hidden="true">
              <path d="M65 98Q6 74 16 16" stroke="currentColor" strokeWidth="3" fill="none" />
              <path d="M16 25Q9 11 23 1Q27 16 16 25M16 43Q1 37 2 19Q17 27 16 43M16 43Q17 25 33 20Q32 36 16 43M23 64Q6 59 3 42Q20 46 23 64M23 64Q18 47 36 38Q36 56 23 64M38 82Q18 82 11 66Q29 64 38 82M38 82Q28 65 43 56Q47 71 38 82M59 95Q41 103 25 88Q46 82 59 95M59 95Q43 85 54 70Q65 82 59 95" />
            </svg>
          ))}
          <b>{title}</b>
        </div>
        <p>
          {won(winner.totalAsset)}
          <strong>{percent(winner.profitRate, 2)}</strong>
        </p>
      </div>
      <div className={s.board}>
        <div className={s.row}>
          <span>순위</span>
          <span>참가자</span>
          <span>총자산</span>
          <span>수익률</span>
        </div>
        {rows.map((r) => (
          <div
            key={r.playerId}
            data-first={r.rank === 1}
            data-me={r.playerId === me.playerId}
            className={s.row}
          >
            <span>{r.rank}위</span>
            <span>
              {name(r.playerId)}
              {r.playerId === me.playerId && <small>나</small>}
            </span>
            <b>{won(r.totalAsset)}</b>
            <span className={tone(r.profitRate)}>{percent(r.profitRate, 2)}</span>
          </div>
        ))}
        <div className={s.summary}>
          <div>
            내 총자산&emsp;{won(me.totalAsset)}
            <p>
              현금 {won(me.cash)} ＋ 주식 평가액 {won(me.totalAsset - me.cash)}
            </p>
          </div>
          <button onClick={() => modal.current?.showModal()}>
            <svg
              width="19"
              height="19"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M2 2v16h16M5 13l4-5 3 2 6-7" />
            </svg>
            종목별 차트
          </button>
          <button onClick={review}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3.06 11a9 9 0 1 1 2.02 6.75M3 5v6h6M12 7v5l3 2" />
            </svg>
            이번 판 돌아보기
          </button>
        </div>
      </div>
      <footer className={common.footer}>
        <button onClick={wait}>
          대기실로 돌아가기 <span aria-hidden="true">→</span>
        </button>
      </footer>
      <dialog ref={modal} className={s.modal} aria-label="종목별 차트">
        <div>
          <h2>종목별 차트</h2>
          <button aria-label="닫기" onClick={() => modal.current?.close()}>
            ×
          </button>
        </div>
        <nav>
          {companies.map((c, i) => (
            <button key={c.companyId} aria-pressed={i === selected} onClick={() => setSelected(i)}>
              {c.name}
            </button>
          ))}
        </nav>
        {company && (
          <section className={tone(company.changeRate ?? 0)}>
            <PriceChart key={selected} name={company.name} points={points} />
          </section>
        )}
      </dialog>
    </div>
  )
}
