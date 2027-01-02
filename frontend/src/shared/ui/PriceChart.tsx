import { memo, useState } from 'react'
import { won, type PricePoint } from '../../game/market'
import s from './PriceChart.module.css'

export const PriceChart = memo(function PriceChart({
  points,
  name,
}: {
  points: PricePoint[]
  name: string
}) {
  const [cursor, setCursor] = useState<number | null>(null)
  const values = points.map((p) => p.price)
  const min = Math.min(...values),
    max = Math.max(...values)
  const step = Math.max(1, 10 ** Math.floor(Math.log10((max - min) / 3 || 1)))
  const interval = Math.ceil((max - min || max * 0.03 || 1) / (3 * step)) * step
  const high = max === min ? max + interval : Math.ceil(max / step) * step
  const low = Math.min(high - 3 * interval, Math.floor(min / step) * step)
  const active = cursor === null ? null : points[cursor]
  const x = (i: number) => (points.length === 1 ? 50 : (i * 100) / (points.length - 1))
  const y = (price: number) => ((high - price) * 100) / (high - low)
  const label = (p: PricePoint, i: number) =>
    i === points.length - 1
      ? '현재'
      : p.round < 0
        ? -p.round + '일 전'
        : p.round === 0
          ? '시작'
          : p.round + 'R'
  return (
    <div
      className={s.chart}
      aria-label={name + ' 가격 차트'}
      role="group"
      onMouseLeave={() => setCursor(null)}
    >
      <div className={s.plot}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={s.grid} style={{ top: (i * 100) / 3 + '%' }}>
            <span>{Math.round(high - ((high - low) * i) / 3).toLocaleString('ko-KR')}</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline
            points={points.map((p, i) => x(i) + ',' + y(p.price)).join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {points.map((p, i) => (
          <button
            key={p.round}
            type="button"
            style={{ left: x(i) + '%', top: y(p.price) + '%' }}
            aria-label={label(p, i) + ' ' + won(p.price)}
            onMouseEnter={() => setCursor(i)}
            onFocus={() => setCursor(i)}
            onClick={() => setCursor(i)}
            onBlur={() => setCursor(null)}
            data-current={i === points.length - 1}
            data-active={cursor === i}
          />
        ))}
        {points.map((p, i) => (
          <span key={p.round} className={s.day} style={{ left: x(i) + '%' }}>
            {label(p, i)}
          </span>
        ))}
        {active && cursor !== null && (
          <span
            className={s.tip}
            style={{ left: Math.max(7, Math.min(93, x(cursor))) + '%', top: y(active.price) + '%' }}
          >
            {won(active.price)}
          </span>
        )}
      </div>
    </div>
  )
})
