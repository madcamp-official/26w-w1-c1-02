import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { roomQuery, screens, type Playing, type Session } from '../game/room'
import { Choices } from '../features/share/Choices'
import { Chat } from '../features/rumors/Chat'
import { request } from '../shared/api/request'
import { errorMessage } from '../features/lobby/api'
import s from './Phase.module.css'

export function Phase({
  state,
  session,
  locked,
  onThrow,
}: {
  state: Playing
  session: Session
  locked: boolean
  onThrow: () => void
}) {
  const [draft, setDraft] = useState<boolean | null>(null)
  const client = useQueryClient()
  const share = state.phase === 'SHARE'
  const choice = state.myClue.sharedIsTrue ?? draft
  const mutation = useMutation({
    onMutate: () => {
      if (share) onThrow()
    },
    mutationFn: (value: boolean | null) =>
      request('rooms/' + session.code + (share ? '/rumor' : '/ready'), {
        method: 'POST',
        token: session.token,
        body: share ? { isTrue: value } : { phase: 'CHECK' },
      }),
    onSettled: () => client.invalidateQueries({ queryKey: roomQuery(session).queryKey }),
  })
  const done =
    state.me.isReady || mutation.isSuccess || (share && state.myClue.sharedIsTrue !== null)
  const disabled = locked || done || mutation.isPending
  const label = share
    ? choice === null
      ? '공유하기'
      : choice
        ? '진실 공유하기'
        : '거짓 공유하기'
    : '소문 확인 완료'
  return (
    <>
      <h1 className={s.sr}>{screens[state.phase]}</h1>
      <div className={s.body}>
        {share ? (
          <Choices
            played={done || mutation.isPending}
            clue={state.myClue}
            choice={choice}
            locked={disabled}
            onSelect={setDraft}
          />
        ) : (
          <Chat
            arriving
            players={state.players}
            rumors={state.rumors}
            playerId={state.me.playerId}
          />
        )}
      </div>
      <footer className={s.footer}>
        <span role="status">
          {state.readyCount} / {state.players.filter((p) => !p.hasLeft).length}명 완료
        </span>
        {done ? (
          <strong>{share ? '공유 완료' : '확인 완료'}</strong>
        ) : (
          <button
            disabled={disabled || (share && choice === null)}
            onClick={() => mutation.mutate(choice)}
          >
            {mutation.isPending ? '처리 중…' : label}
            {!(share && choice === null) && (
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.58"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 10h12m-5-5 5 5-5 5" />
              </svg>
            )}
          </button>
        )}
        {mutation.isError && !done && <span role="alert">{errorMessage(mutation.error)}</span>}
      </footer>
    </>
  )
}
