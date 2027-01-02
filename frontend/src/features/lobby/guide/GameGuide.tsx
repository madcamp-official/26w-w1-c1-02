import { useRef, useState } from 'react'
import cash from './cash.svg'
import share from './share.png'
import fire from './fire.svg'
import trade from './trade.png'
import result from './result.png'
import s from './GameGuide.module.css'

const pages = [
  {
    image: cash,
    title: (
      <>
        <span>1,000만 원</span>으로 시작해요
      </>
    ),
  },
  {
    image: share,
    title: (
      <>
        <span>진실과 거짓</span> 중 하나를 공유해요
      </>
    ),
  },
  {
    image: trade,
    title: (
      <>
        주식을 거래해서 <span>수익을 올려요</span>
      </>
    ),
  },
  {
    image: fire,
    title: (
      <>
        <span>매수가 몰리면</span> 더 오를 수 있어요
      </>
    ),
    legend: true,
  },
  {
    image: result,
    title: (
      <>
        <span>가장 많은 수익</span>을 올린 사람이 승리해요
      </>
    ),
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
            <h2>{page.title}</h2>
            <img src={page.image} alt="" />
            {page.legend && (
              <div className={s.legend}>
                <span>🔥 매수 집중 · 과대평가</span>
                <span>🧊 매도 집중 · 과소평가</span>
              </div>
            )}
            <div className={s.dots} role="img" aria-label={`${pages.length}장 중 ${index + 1}번째`}>
              {pages.map((step, i) => (
                <i key={step.image} data-current={index === i} />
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
