import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { request } from '../../shared/api/request'
import type { Finished, Session } from '../../game/room'
import { won } from '../../game/market'
import { percent, type Review as History } from '../../game/results'
import { Events } from './Events'
import { tone } from './tone'
import s from './Results.module.css'

export function Review({
  state,
  session,
  back,
}: {
  state: Finished
  session: Session
  back: () => void
}) {
  const [index, setIndex] = useState(0)
  const [author, setAuthor] = useState('')
  const { data, error, refetch } = useQuery({
    queryKey: ['review', session.code, session.playerId],
    queryFn: () => request<History>('rooms/' + session.code + '/review', { token: session.token }),
    staleTime: Infinity,
    retry: false,
  })
  const round = data?.rounds[index]
  if (!round)
    return (
      <div className={s.loading}>
        {error ? (
          <>
            <p role="alert">복기를 불러오지 못했어요.</p>
            <button onClick={() => refetch()}>다시 시도</button>
          </>
        ) : (
          <p>기록을 불러오고 있어요.</p>
        )}
        <button onClick={back}>최종 순위로 돌아가기</button>
      </div>
    )
  return (
    <div className={s.review}>
      <div className={s.tools}>
        <h1>이번 판 돌아보기</h1>
        <div>
          {data.rounds.map((r, i) => (
            <button key={r.round} aria-pressed={i === index} onClick={() => setIndex(i)}>
              {r.round}R
            </button>
          ))}
        </div>
        <select aria-label="작성자" value={author} onChange={(e) => setAuthor(e.target.value)}>
          <option value="">전체 작성자</option>
          {state.ranking.map((r) => (
            <option key={r.playerId} value={r.playerId}>
              {state.players.find((p) => p.playerId === r.playerId)?.nickname}
            </option>
          ))}
        </select>
      </div>
      <div className={s.panel}>
        <Events
          key={index + author}
          breakingNews={round.breakingNews}
          events={round.events.filter((e) => !author || e.playerId === Number(author))}
          players={state.players}
          companies={state.companies}
          me={session.playerId}
        />
        <div className={s.detail}>
          <section>
            <small>
              {round.round}라운드 · {round.title}
            </small>
            <h2>{round.explanation}</h2>
          </section>
          <div className={s.prices}>
            {round.prices.map((p) => (
              <div key={p.companyId}>
                {state.companies.find((c) => c.companyId === p.companyId)?.name}
                <b>{won(p.price)}</b>
                <small className={tone(p.correctionRate)}>보정 {percent(p.correctionRate)}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
      <footer className={s.footer}>
        <span>
          {round.round} / {data.rounds.length} 라운드 · {round.title}
        </span>
        <button onClick={back}>
          최종 순위로 돌아가기 <span aria-hidden="true">→</span>
        </button>
      </footer>
    </div>
  )
}
