import s from './GamePreview.module.css'

const rumors = [
  ['여우', '온누리제약의 임상 취소가 8곳에 달해요.'],
  ['지민 (나)', '병원 8곳이 온누리제약의 임상 시험에 참여했어요.'],
  ['고래', '하늘배송이 한빛드론과 계약을 맺었대요.'],
  ['불개미', '한빛드론이 시험기를 공개했어요.'],
]

export function GamePreview() {
  return (
    <div
      className={s.frame}
      role="img"
      aria-label="게임 미리보기. 진실과 거짓 중 하나를 공유하고 소문을 읽어 주식을 거래해요."
    >
      <div className={s.stage} aria-hidden="true">
        <div className={s.top}>
          <img src="/brand.svg" alt="" />
          Stock Poker<small>↪ 나가기</small>
        </div>
        <div className={s.bar}>
          1 / 6 라운드&emsp;│&emsp;<b>◷ 00:10</b>
          <small>
            내 총자산&emsp;<b>10,000,000원</b>
          </small>
        </div>
        <div className={s.trade}>
          <div className={s.market}>
            <div className={s.tickers}>
              {['한빛드론', '태산드론', '온누리제약', '하늘배송'].map((name, i) => (
                <div key={name}>
                  {name}
                  <strong>{['54,000', '32,000', '76,000', '21,800'][i]}원</strong>
                </div>
              ))}
            </div>
            <div className={s.price}>
              76,000원 <span>+1,200원 (+1.60%)</span>
              <small>보유 0주&emsp;·&emsp;주문 가능 10,000,000원</small>
            </div>
            <svg viewBox="0 0 780 233">
              {[76000, 74000, 72000, 70000].map((price, i) => (
                <g key={price}>
                  <path d={'M10 ' + (20 + 55 * i) + 'h685'} stroke="#e6e8ed" />
                  <text x="710" y={25 + 55 * i}>
                    {price.toLocaleString('ko-KR')}
                  </text>
                </g>
              ))}
              <polyline
                points="10,113 124,174 238,147 352,95 466,147 580,48 694,20"
                fill="none"
                stroke="#ce273e"
                strokeWidth="3"
              />
              {[113, 174, 147, 95, 147, 48, 20].map((y, i) => (
                <g key={i}>
                  <circle
                    cx={10 + i * 114}
                    cy={y}
                    r={i === 6 ? 6 : 4}
                    stroke="#ce273e"
                    strokeWidth="2"
                    fill={i === 6 ? '#ce273e' : 'white'}
                  />
                  <text x={i * 114} y="224">
                    {i === 6 ? '현재' : 6 - i + '일 전'}
                  </text>
                </g>
              ))}
            </svg>
            <div className={s.order}>
              <div>
                주문 수량<strong>−&emsp;&emsp;&emsp; 10주 &emsp;&emsp;&emsp;+</strong>
                25%&emsp;&emsp; 50%&emsp;&emsp; 75%&emsp;&emsp; 100%
              </div>
              <div>
                예상 주문 금액&emsp;&emsp;&emsp; 760,000원<strong>10주 즉시 매수</strong>
                <strong>매도 불가 · 보유 0주</strong>
              </div>
            </div>
          </div>
          <aside>
            내 정보<p>병원 8곳이 온누리제약의 임상 시험에 참여했어요.</p>소문 요약
            {rumors
              .filter((_, i) => i !== 1)
              .map(([name, text]) => (
                <p key={name}>
                  <b>{name}</b>
                  {text}
                </p>
              ))}
          </aside>
        </div>
        <div className={s.cards}>
          {['진실', '거짓'].map((label, i) => (
            <div key={label}>
              <b>{label}</b>
              <strong>
                {i ? 2 : 8} <small>곳 참여</small>
              </strong>
              임상 시험 참여 병원<p>병원 {i ? 2 : 8}곳이 온누리제약의 임상 시험에 참여했어요.</p>
            </div>
          ))}
        </div>
        <div className={s.chat}>
          주식 단톡방&emsp;4
          {rumors.map(([name, text]) => (
            <div key={name}>
              {name}
              <p>{text}</p>
            </div>
          ))}
        </div>
        <div className={s.done}>주문 없이 거래 종료&emsp;→</div>
      </div>
    </div>
  )
}
