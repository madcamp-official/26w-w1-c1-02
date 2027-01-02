import { memo, useRef } from 'react'
import type { Playing } from '../../game/room'
import { Emphasis } from '../../shared/ui/Emphasis'
import { Chat } from '../rumors/Chat'
import s from './News.module.css'

type NewsProps = Pick<Playing, 'players' | 'rumors'> & { playerId: number; clue: string }
export const News = memo(function News({ players, rumors, playerId, clue }: NewsProps) {
  const modal = useRef<HTMLDialogElement>(null)
  const others = rumors.filter((r) => r.playerId !== playerId)
  return (
    <aside className={s.news}>
      <section>
        <h2>내 정보</h2>
        <p>
          <Emphasis text={clue} />
        </p>
      </section>
      <h2>소문 요약</h2>
      <div className={s.summaries}>
        {others.map((r) => (
          <article key={r.playerId}>
            <b>{players.find((p) => p.playerId === r.playerId)?.nickname}</b>
            <p>
              <Emphasis text={r.summary} />
            </p>
          </article>
        ))}
      </div>
      <button onClick={() => modal.current?.showModal()}>
        <span className={s.desktop}>
          소문 전체 보기 <span aria-hidden="true">→</span>
        </span>
        <span className={s.mobile}>소문 다시 보기</span>
      </button>
      <dialog
        ref={modal}
        className={s.modal}
        aria-label="소문 전체 보기"
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close()
        }}
      >
        <Chat players={players} rumors={rumors} playerId={playerId} />
        <button onClick={() => modal.current?.close()}>
          <span className={s.desktop}>
            <span aria-hidden="true">×</span>
            <span className={s.sr}>닫기</span>
          </span>
          <span className={s.mobile}>거래로 돌아가기</span>
        </button>
      </dialog>
    </aside>
  )
})
