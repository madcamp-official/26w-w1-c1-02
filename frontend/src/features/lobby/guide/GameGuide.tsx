import { useRef, useState } from 'react'
import goal from './goal.png'
import share from './share.png'
import rumors from './rumors.png'
import trade from './trade.png'
import result from './result.png'
import s from './GameGuide.module.css'

const pages = [
  {
    name: '게임 목표',
    image: goal,
    highlight: '1,000만 원',
    title: '으로 시작해요',
    lines: [
      '네 명이 소문을 주고받으며 주식에 투자해요.',
      '6라운드 뒤 총자산이 가장 많으면 우승해요.',
    ],
  },
  {
    name: '정보 공유',
    image: share,
    highlight: '진실과 거짓',
    title: ' 중 하나를 골라요',
    lines: [
      '나만 아는 사건을 그대로 전하거나 속일 수 있어요.',
      '시간 안에 공유하지 않으면 진실이 올라가요.',
    ],
  },
  {
    name: '소문 확인',
    image: rumors,
    highlight: '네 사람의 말',
    title: '을 비교해 보세요',
    lines: [
      '나는 병원 8곳이 참여했다고 아는데,',
      '누군가 8곳이 취소했다고 해요. 누구 말이 맞을까요?',
    ],
  },
  {
    name: '거래',
    image: trade,
    highlight: '매수가 몰리면',
    title: ' 더 오를 수 있어요',
    lines: ['많은 사람이 많은 양을 오래 보유할수록', '가격이 더 크게 부풀어요.'],
  },
  {
    name: '결과',
    image: result,
    highlight: '누가 속였는지',
    title: ' 공개돼요',
    lines: [
      '실제 사건과 주가 변동, 내 손익을 확인하세요.',
      '마지막엔 현금과 최종 기준가로 계산한 주식 가치를 더해요.',
    ],
  },
]

export function GameGuide() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState(0)
  const page = pages[index]
  const last = index === pages.length - 1
  const close = () => dialog.current?.close()
  return (
    <>
      <button
        className={s.trigger}
        aria-haspopup="dialog"
        onClick={() => {
          setIndex(0)
          dialog.current?.showModal()
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="8.4" />
          <path d="M7.6 7.6a2.4 2.4 0 1 1 3.8 2c-1 .6-1.4 1-1.4 2M10 14.3v.1" />
        </svg>
        게임 가이드
      </button>
      <dialog
        ref={dialog}
        aria-label="게임 가이드"
        className={s.modal}
        onClick={(e) => {
          if (e.currentTarget === e.target) close()
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' && index > 0) setIndex(index - 1)
          if (e.key === 'ArrowRight' && !last) setIndex(index + 1)
        }}
      >
        <div className={s.panel}>
          {index > 0 && (
            <button aria-label="이전" className={s.back} onClick={() => setIndex(index - 1)} />
          )}
          <button aria-label="닫기" className={s.close} onClick={close} />
          <div aria-live="polite" aria-atomic="true">
            <p className={s.label}>{page.name}</p>
            <h2>
              <span>{page.highlight}</span>
              {page.title}
            </h2>
            <img src={page.image} alt="" />
            <div className={s.description} data-trade={page.image === trade}>
              {page.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {page.image === trade && (
                <div className={s.legend}>
                  <span>🔥 매수 집중 · 과대평가</span>
                  <span>🧊 매도 집중 · 과소평가</span>
                </div>
              )}
            </div>
            <div className={s.dots} role="img" aria-label={`${pages.length}장 중 ${index + 1}번째`}>
              {pages.map((step, i) => (
                <i key={step.name} data-current={index === i} />
              ))}
            </div>
          </div>
          <button className={s.next} onClick={last ? close : () => setIndex(index + 1)}>
            {last ? '확인' : '다음'}
          </button>
        </div>
      </dialog>
    </>
  )
}
