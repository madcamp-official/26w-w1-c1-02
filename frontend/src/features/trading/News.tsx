import { useRef } from 'react'
import type { Playing } from '../../game/room'
import { Emphasis } from '../../shared/ui/Emphasis'
import { Chat } from '../rumors/Chat'
import s from './News.module.css'

export function News({ state }: { state: Playing }) {
  const modal = useRef<HTMLDialogElement>(null)
  const others = state.rumors.filter((r) => r.playerId !== state.me.playerId)
  return (
    <aside className={s.news}>
      <section>
        <h2>내 정보</h2>
        <p>
          <Emphasis text={state.myClue.true.text} />
        </p>
      </section>
      <h2>
        소문 요약 <small>{others.length}건</small>
      </h2>
      <div className={s.summaries}>
        {others.map((r) => (
          <article key={r.playerId}>
            <b>{state.players.find((p) => p.playerId === r.playerId)?.nickname}</b>
            <p>
              <Emphasis text={r.summary} />
            </p>
          </article>
        ))}
      </div>
      <button onClick={() => modal.current?.showModal()}>
        소문 전체 보기 <span aria-hidden="true">→</span>
      </button>
      <dialog
        ref={modal}
        className={s.modal}
        aria-label="소문 전체 보기"
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close()
        }}
      >
        <Chat state={state} />
        <button aria-label="닫기" onClick={() => modal.current?.close()}>
          ×
        </button>
      </dialog>
    </aside>
  )
}
