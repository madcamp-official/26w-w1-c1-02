import { useMemo, useRef, useState } from 'react'
import { orderSize, quote, signed, won, type Company, type Order } from '../../game/market'
import type { Playing, Session } from '../../game/room'
import { PriceChart } from '../../shared/ui/PriceChart'
import { ApiError } from '../../shared/api/request'
import { TradeIntro } from './TradeIntro'
import { News } from './News'
import { useOrders } from './useOrders'
import s from './Trading.module.css'

function Ticker({ company }: { company: Company }) {
  return (
    <>
      <span>
        {company.name}
        {company.mood === 'HOT' && (
          <span role="img" aria-label="과열">
            🔥
          </span>
        )}
        {company.mood === 'COLD' && (
          <span role="img" aria-label="저평가">
            🧊
          </span>
        )}
      </span>
      <strong>{won(company.price)}</strong>
    </>
  )
}

type Props = { state: Playing; session: Session; locked: boolean; opening: boolean }
export function Trading({ state, session, locked, opening }: Props) {
  const market = useRef<HTMLElement>(null)
  const { me, companies } = state
  const [selected, setSelected] = useState(() => {
    const owned = companies.find((c) =>
      me.holdings.some((h) => h.companyId === c.companyId && h.quantity > 0),
    )
    return (owned ?? companies[0])?.companyId
  })
  const [input, setInput] = useState('10')
  const [basis, setBasis] = useState<Order['side']>('BUY')
  const { mutation, send } = useOrders(session, state)
  const company = companies.find((c) => c.companyId === selected) ?? companies[0]
  const currentQuote = useMemo(() => company && quote(company), [company])
  if (!company || !currentQuote) return <p role="alert">시세를 불러오고 있어요.</p>
  const { companyId, price } = company
  const { points, amount, rate } = currentQuote
  const holding = me.holdings.find((h) => h.companyId === companyId)
  const held = holding?.quantity ?? 0
  const profit = holding ? Math.round((price - holding.avgPrice) * held) : 0
  const maxBuy = Math.floor(me.cash / price)
  const size = orderSize(input)
  const quantity = Number.isSafeInteger(size * price) ? size : 0
  const selling = held > 0 && basis === 'SELL'
  const max = selling ? held : maxBuy
  const disabled = locked || me.isReady || mutation.isPending
  const receipt = mutation.isSuccess && mutation.data ? mutation.variables : null
  const filled = companies.find((c) => c.companyId === receipt?.companyId)
  const invalid = !quantity
    ? '1주 이상 정수로 입력해 주세요.'
    : quantity > Math.max(held, maxBuy)
      ? '주문 가능한 수량을 초과했어요.'
      : null
  function submit(side: Order['side']) {
    if (!disabled && quantity > 0 && quantity <= (side === 'BUY' ? maxBuy : held))
      send({ companyId, quantity, side })
  }
  function choose(id: number) {
    if (id === companyId) return
    setSelected(id)
    setInput('10')
    setBasis('BUY')
  }
  const direction = (amount ?? 0) > 0 ? s.up : (amount ?? 0) < 0 ? s.down : ''
  return (
    <>
      <h1 className={s.hidden}>거래</h1>
      <div className={s.layout}>
        <section ref={market} className={s.market} aria-label="주식 주문">
          <div className={s.tickers}>
            {companies.map((c) => (
              <button
                key={c.companyId}
                aria-pressed={companyId === c.companyId}
                onClick={() => choose(c.companyId)}
                disabled={mutation.isPending}
              >
                <Ticker company={c} />
              </button>
            ))}
          </div>
          <div className={s.quote}>
            <strong>{won(price)}</strong>
            <span className={direction}>
              {amount === null ? '—' : signed(amount)}
              {rate !== null && ' (' + (rate > 0 ? '+' : '') + rate.toFixed(2) + '%)'}
            </span>
            <div className={s.assets}>
              <div>
                <span>보유 {held.toLocaleString()}주</span>
                <span className={s.separator}>&emsp;·&emsp;</span>
                <span>주문 가능 {won(me.cash)}</span>
              </div>
              {holding && held > 0 ? (
                <div>
                  <span>평균 {won(Math.round(holding.avgPrice))}</span>
                  <span className={s.separator}>&emsp;·&emsp;</span>
                  <span>
                    평가손익{' '}
                    <b className={profit > 0 ? s.up : profit < 0 ? s.down : ''}>{signed(profit)}</b>
                  </span>
                </div>
              ) : (
                <div className={s.noPosition}>
                  <span>평균 —</span>
                  <span>평가손익 —</span>
                </div>
              )}
            </div>
          </div>
          <div className={[s.chart, direction].join(' ')}>
            <PriceChart key={companyId} points={points} name={company.name} />
          </div>
          <div className={s.order}>
            <fieldset disabled={disabled} className={s.quantity}>
              <div className={s.row}>
                <label htmlFor="order-size">주문 수량</label>
                {held > 0 && (
                  <div className={s.mode} aria-label="비율 기준" role="group">
                    <button aria-pressed={!selling} onClick={() => setBasis('BUY')}>
                      매수 기준
                    </button>
                    <button aria-pressed={selling} onClick={() => setBasis('SELL')}>
                      매도 기준
                    </button>
                  </div>
                )}
                <small>최대 {max}주</small>
              </div>
              <div className={s.stepper}>
                <button
                  disabled={quantity <= 1}
                  aria-label="수량 줄이기"
                  onClick={() => setInput(String(quantity - 1))}
                >
                  −
                </button>
                <div>
                  <input
                    id="order-size"
                    value={input}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={12}
                    aria-invalid={!!invalid}
                    style={{ width: Math.max(1, input.length) + 'ch' }}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  주
                </div>
                <button
                  aria-label="수량 늘리기"
                  disabled={quantity >= Math.max(held, maxBuy)}
                  onClick={() => setInput(String(quantity + 1))}
                >
                  ＋
                </button>
              </div>
              <div className={s.parts}>
                {[25, 50, 75, 100].map((n) => (
                  <button
                    key={n}
                    disabled={Math.floor((max * n) / 100) === 0}
                    onClick={() => setInput(String(Math.floor((max * n) / 100)))}
                  >
                    {n}%
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <div className={s.row}>
                예상 주문 금액<strong>{quantity && !invalid ? won(quantity * price) : '—'}</strong>
              </div>
              <div className={s.actions}>
                <button
                  disabled={disabled || !quantity || quantity > maxBuy}
                  onClick={(e) => {
                    if (e.detail < 2) submit('BUY')
                  }}
                >
                  {quantity > maxBuy
                    ? '매수 불가 · 현금 부족'
                    : quantity
                      ? quantity + (held ? '주 더 매수' : '주 즉시 매수')
                      : '즉시 매수'}
                </button>
                <button
                  disabled={disabled || !quantity || quantity > held}
                  onClick={(e) => {
                    if (e.detail < 2) submit('SELL')
                  }}
                >
                  {!held || quantity > held
                    ? '매도 불가 · 보유 ' + held + '주'
                    : quantity
                      ? quantity + '주 즉시 매도'
                      : '즉시 매도'}
                </button>
              </div>
            </div>
          </div>
        </section>
        <News
          clue={state.myClue.true.text}
          players={state.players}
          rumors={state.rumors}
          playerId={me.playerId}
        />
      </div>
      {!opening && !me.isReady && !me.tradeCount && <TradeIntro market={market} />}
      <footer className={s.footer}>
        <div role="status">
          {mutation.isError ? (
            <span role="alert">
              {mutation.error instanceof ApiError && mutation.error.status < 500
                ? mutation.error.message
                : '요청 결과를 확인하지 못했어요. 잔액과 체결 건수를 확인해 주세요.'}
            </span>
          ) : mutation.isPending ? (
            '처리 중…'
          ) : invalid && !me.isReady ? (
            invalid
          ) : receipt && filled ? (
            <>
              <b>✓&emsp;{receipt.side === 'BUY' ? '매수' : '매도'} 완료</b>
              <span>
                <span className={s.receiptName}>{filled.name} </span>
                {receipt.quantity}주 · {won(filled.price * receipt.quantity)}
              </span>
            </>
          ) : (
            <span className={s.current}>{company.name}</span>
          )}
        </div>
        {me.isReady ? (
          <strong>
            {state.readyCount} / {state.players.filter((p) => !p.hasLeft).length}명 완료
          </strong>
        ) : (
          <button disabled={disabled} onClick={() => send(null)}>
            {me.tradeCount ? '체결 ' + me.tradeCount + '건 · 거래 종료' : '주문 없이 거래 종료'}
            <span aria-hidden="true">→</span>
          </button>
        )}
      </footer>
    </>
  )
}
