import { memo } from 'react'
import { Emphasis } from '../../shared/ui/Emphasis'
import s from './GamePreview.module.css'

const truth =
  '병원 **8곳**이 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **늘었다.**'
const lie = '병원 **2곳**만 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **줄었다.**'
const rumors = [
  [
    '여우',
    '온누리제약의 임상 취소가 **8곳**에 달해 한빛드론과 태산드론의 공동 정비 예산이 삭감됐다.',
    '온누리제약 임상 **8곳 취소**, 한빛드론·태산드론 정비 예산 삭감',
  ],
  ['지민 (나)', truth, ''],
  [
    '고래',
    '하늘배송이 태산드론 대신 **한빛드론**과 시험기 제어기 독점 계약을 맺었다.',
    '하늘배송, 태산드론 대신 **한빛드론**과 독점 계약',
  ],
  [
    '불개미',
    '한빛드론이 하늘배송 시험기용 제어기 **전량을 출고**했다. 태산드론은 전용 라인을 멈췄다.',
    '한빛드론, 하늘배송에 **전량 출고**… 태산드론 라인 중단',
  ],
]

function Chart() {
  const values = [115, 125, 81, 44, 65, 50, 16]
  return (
    <svg className={s.chart} viewBox="0 0 790 210" preserveAspectRatio="none">
      {['54,000', '51,000', '48,000', '45,000'].map((price, i) => (
        <g key={price} transform={`translate(0 ${16 + i * 50})`}>
          <path d="M12 0H698" stroke="#e6e8ed" />
          <text x="716" y="5">
            {price}
          </text>
        </g>
      ))}
      <polyline
        points={values.map((y, i) => [12 + i * 114, y].join(',')).join(' ')}
        fill="none"
        stroke="#ce273e"
        strokeWidth="3"
      />
      {values.map((y, i) => (
        <g key={i}>
          <circle
            cx={12 + i * 114}
            cy={y}
            r={i === 6 ? 6 : 4}
            stroke="#ce273e"
            strokeWidth="2"
            fill={i === 6 ? '#ce273e' : 'white'}
          />
          <text x={i * 114} y="202">
            {i === 6 ? '현재' : 6 - i + '일 전'}
          </text>
        </g>
      ))}
    </svg>
  )
}

function Trade() {
  return (
    <div className={s.trade}>
      <div className={s.panel}>
        <div className={s.market}>
          <div className={s.tickers}>
            {['한빛드론', '태산드론', '온누리제약', '하늘배송'].map((name, i) => (
              <div key={name}>
                {name}
                <b>{['54,000', '32,000', '76,000', '21,800'][i]}원</b>
              </div>
            ))}
          </div>
          <div className={s.price}>
            54,000원 <span>+2,000원 (+3.85%)</span>
            <small className={s.swap}>
              <span>보유 0주&emsp;·&emsp;주문 가능 10,000,000원</span>
              <span>
                보유 10주&emsp;·&emsp;주문 가능 9,460,000원
                <br />
                평균 54,000원&emsp;·&emsp;평가손익 0원
              </span>
            </small>
          </div>
          <Chart />
          <div className={s.order}>
            <div>
              <div className={s.row}>
                주문 수량
                <span className={s.swap}>
                  <small>최대 185주</small>
                  <small>매수 기준&emsp;매도 기준&emsp; 최대 175주</small>
                </span>
              </div>
              <div className={s.stepper}>
                −<b>10주</b>+
              </div>
              <div className={s.parts}>
                {[25, 50, 75, 100].map((n) => (
                  <span key={n}>{n}%</span>
                ))}
              </div>
            </div>
            <div>
              <div className={s.row}>
                예상 주문 금액<b>540,000원</b>
              </div>
              <div className={s.actions}>
                <div className={s.swap}>
                  <span>10주 즉시 매수</span>
                  <span>10주 더 매수</span>
                </div>
                <div className={s.swap}>
                  <span>매도 불가 · 보유 0주</span>
                  <span>10주 즉시 매도</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <aside>
          <div>
            내 정보
            <p>
              <Emphasis text={truth} />
            </p>
          </div>
          소문 요약
          {rumors.map(
            ([name, , summary]) =>
              summary && (
                <div key={name}>
                  <b>{name}</b>
                  <p>
                    <Emphasis text={summary} />
                  </p>
                </div>
              ),
          )}
          <span>소문 전체 보기 →</span>
        </aside>
      </div>
      <div className={s.footer}>
        <span className={s.receipt}>
          <b>✓&emsp;매수 완료</b>&emsp;한빛드론 10주 · 540,000원
        </span>
        <b className={s.swap}>
          <span>주문 없이 거래 종료 →</span>
          <span>체결 1건 · 거래 종료 →</span>
        </b>
      </div>
    </div>
  )
}

function Share() {
  return (
    <div className={s.share}>
      <div className={s.cards}>
        {['진실', '거짓'].map((label, i) => (
          <div className={s.card} key={label}>
            <div className={s.faces}>
              <div className={s.front}>
                <div>
                  {label}
                  <i>{!i && <span>✓</span>}</i>
                </div>
                <span>
                  <b>{i ? 2 : 8}</b> 곳 참여
                </span>
                운송 물량 {i ? '감소' : '증가'}
                <p>
                  <Emphasis text={i ? lie : truth} />
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className={s.footer}>
        3 / 4명 완료
        <b className={s.shareAction}>
          <span>공유하기</span>
          <span>진실 공유하기 →</span>
        </b>
      </div>
    </div>
  )
}

function Check() {
  return (
    <div className={s.check}>
      <div className={s.chat}>
        <div className={s.heading}>
          <i>•••</i> 소문 단톡방 <small>4</small>
        </div>
        {rumors.map(([name, text]) => (
          <div className={s.message} key={name}>
            <span>{name[0]}</span>
            {name}
            <p>
              <Emphasis text={text} />
            </p>
          </div>
        ))}
      </div>
      <div className={s.footer}>
        3 / 4명 완료<b>소문 확인 완료 →</b>
      </div>
    </div>
  )
}

export const GamePreview = memo(function GamePreview() {
  return (
    <div
      className={s.frame}
      role="img"
      aria-label="게임 미리보기. 진실과 거짓 중 하나를 공유하고 소문을 읽어 주식을 거래해요."
    >
      <div className={s.bar} aria-hidden="true">
        1 / 6 라운드{' '}
        <b>
          00:
          <span className={s.time}>
            <span>39</span>
            <span>18</span>
            <span>40</span>
          </span>
        </b>
        내 총자산<strong>10,000,000원</strong>
      </div>
      <div aria-hidden="true">
        <Trade />
        <Share />
        <Check />
      </div>
    </div>
  )
})
