import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import marketStyles from './Trading.module.css'
import s from './TradeIntro.module.css'

const key = 'stock-poker:trade-intro:v1'
let dismissed = false

function shouldShow() {
  try {
    return !dismissed && localStorage.getItem(key) !== 'seen'
  } catch {
    return !dismissed
  }
}

function measure(market: HTMLElement) {
  const rect = (selector: string) => market.querySelector(selector)!.getBoundingClientRect()
  const tickers = rect('.' + marketStyles.tickers)
  const first = rect('.' + marketStyles.tickers + ' button')
  const chart = rect('.' + marketStyles.chart)
  const quantity = rect('.' + marketStyles.quantity)
  const buy = rect('.' + marketStyles.actions + ' button:first-child')
  const sell = rect('.' + marketStyles.actions + ' button:last-child')
  const compact = window.innerHeight <= 870
  const pad = compact ? 6 : 11
  const top = tickers.bottom + (compact ? 5 : 21)
  const bottom = chart.bottom - (compact ? 3 : 12)
  const holes = [
    [
      tickers.left - 13,
      tickers.top - pad,
      tickers.width + 26,
      tickers.height + pad + (compact ? 1 : pad),
      compact ? 12 : 18,
    ],
    [chart.left - 13, top, chart.width + 26, bottom - top, 18],
    [quantity.left - 12, quantity.top - pad, quantity.width + 24, quantity.height + 2 * pad, 18],
    ...[buy, sell].map((b) => [b.left, b.top, b.width, b.height, 12]),
  ]
  const center = (r: DOMRect) => r.left + r.width / 2
  const base = Math.min(
    window.innerHeight - (compact ? 58 : 86),
    quantity.bottom + (compact ? 51 : 63),
  )
  const side = Math.min(chart.right + 250, (chart.right + 13 + window.innerWidth) / 2)
  const latest = rect('.' + marketStyles.chart + ' [data-current="true"]')
  return {
    holes,
    base,
    side,
    first: center(first),
    tickerTop: tickers.top - pad,
    chartRight: chart.right + 13,
    chartY: latest.top + latest.height / 2,
    orders: [
      {
        label: '주문 수량',
        body: '몇 주를 사고팔지 정해요.',
        target: center(quantity),
        y: quantity.bottom + pad,
        offset: 0,
      },
      {
        label: '매수',
        body: '지금 가격으로 주식을 사요.',
        target: center(buy),
        y: buy.bottom,
        offset: -27,
      },
      {
        label: '매도',
        body: '가진 주식을 지금 가격에 팔아요.',
        target: center(sell),
        y: sell.bottom,
        offset: 60,
      },
    ],
  }
}

export function TradeIntro({ market }: { market: RefObject<HTMLElement | null> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(shouldShow)
  const [layout, setLayout] = useState<ReturnType<typeof measure>>()
  useLayoutEffect(() => {
    const node = market.current
    const modal = dialog.current
    if (!open || !node || !modal) return
    function update() {
      if (market.current) setLayout(measure(market.current))
    }
    update()
    const frame = requestAnimationFrame(() => modal.showModal())
    const observer = new ResizeObserver(update)
    observer.observe(node)
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', update)
      modal.close()
    }
  }, [market, open])
  function finish() {
    dismissed = true
    try {
      localStorage.setItem(key, 'seen')
    } catch {
      /* In-memory dismissal still works. */
    }
    setOpen(false)
  }
  if (!open) return null
  return (
    <dialog className={s.overlay} ref={dialog} aria-label="첫 거래 안내" onCancel={finish}>
      {layout && (
        <>
          <svg className={s.shade} aria-hidden="true">
            <defs>
              <mask id="trade-cutouts">
                <rect width="100%" height="100%" fill="white" />
                {layout.holes.map(([x, y, width, height, rx], i) => (
                  <rect key={i} x={x} y={y} width={width} height={height} rx={rx} />
                ))}
              </mask>
              <marker
                id="trade-arrow"
                markerUnits="userSpaceOnUse"
                markerWidth="26"
                markerHeight="26"
                refX="13"
                refY="13"
                orient="auto"
              >
                <path d="M3 4 13 13 3 22" />
              </marker>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="#001f19"
              opacity=".9"
              mask="url(#trade-cutouts)"
            />
            <g markerEnd="url(#trade-arrow)">
              <path d={`M${layout.first + 89} ${layout.tickerTop - 80} q-89 0 -89 70`} />
              <path d={`M${layout.chartRight + 76} ${layout.chartY + 5} q-34 0 -62 -5`} />
              {layout.orders.map(({ label, target, y, offset }) => {
                const start = layout.base - 5
                const end = y + 9
                return (
                  <path
                    key={label}
                    d={`M${target + offset} ${start} Q${target + offset} ${(start + end) / 2} ${target} ${end}`}
                  />
                )
              })}
            </g>
          </svg>
          <p className={s.company} style={{ left: layout.first + 104, top: layout.tickerTop - 80 }}>
            거래할 회사를 고르세요
          </p>
          <section className={s.graph} style={{ left: layout.side, top: layout.chartY }}>
            <h2>주가 그래프</h2>
            <strong>왼쪽은 과거, 오른쪽 끝은 지금이에요.</strong>
            <p>
              회사의 가치가 높아지면{' '}
              <br />
              주가도 오를 수 있어요.
            </p>
          </section>
          {layout.orders.map(({ label, body, target, offset }) => (
            <section
              className={s.note}
              key={label}
              style={{ left: target + offset, top: layout.base }}
            >
              <h2>{label}</h2>
              <p>{body}</p>
            </section>
          ))}
          <button style={{ left: layout.side, top: layout.base + 6 }} onClick={finish}>
            알겠어요
          </button>
        </>
      )}
    </dialog>
  )
}
