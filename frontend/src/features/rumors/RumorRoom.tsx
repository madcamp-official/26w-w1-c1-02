import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { maxWords, reactions } from '../../../../backend/src/chatWords'
import { roomQuery, type Playing, type Session } from '../../game/room'
import { request } from '../../shared/api/request'
import { errorMessage } from '../lobby/api'
import { Chat, ChatIcon, rumorDelay, rumorDuration } from './Chat'
import s from './RumorRoom.module.css'

type Props = { state: Playing; session: Session; locked: boolean }

export function RumorRoom({ state, session, locked }: Props) {
  const { players, rumors, companies, me, messages = [] } = state
  const [showChat, setShowChat] = useState(false)
  const [open, setOpen] = useState(false)
  const [words, setWords] = useState<string[]>([])
  const [cooling, setCooling] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const draft = useRef<HTMLDivElement>(null)
  const client = useQueryClient()
  const send = useMutation({
    mutationFn: () =>
      request('rooms/' + session.code + '/chat', {
        method: 'POST',
        token: session.token,
        body: { round: state.round, words },
      }),
    onSuccess: () => {
      setWords([])
      setCooling(true)
      void client.invalidateQueries({ queryKey: roomQuery(session).queryKey })
    },
  })
  useEffect(() => {
    // 마지막 소문이 등장한 뒤에만 단어를 고를 수 있다.
    const timer = setTimeout(
      () => setOpen(true),
      Math.max(0, rumors.length - 1) * rumorDelay + rumorDuration,
    )
    return () => clearTimeout(timer)
  }, [rumors.length])
  useEffect(() => {
    if (!cooling) return
    const timer = setTimeout(() => setCooling(false), 1000)
    return () => clearTimeout(timer)
  }, [cooling])
  useEffect(() => {
    const el = log.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, showChat, open])
  useEffect(() => {
    const el = draft.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [words.length])
  const groups = [companies.map((c) => c.name), players.map((p) => p.nickname), reactions]
  const disabled = locked || !open || send.isPending
  return (
    <div className={s.room} data-chat={showChat}>
      <div className={s.tabs}>
        <button aria-pressed={!showChat} onClick={() => setShowChat(false)}>
          소문 {rumors.length}
        </button>
        <button aria-pressed={showChat} disabled={!open} onClick={() => setShowChat(true)}>
          단어 채팅 {messages.length || ''}
        </button>
      </div>
      <Chat arriving players={players} rumors={rumors} playerId={me.playerId} />
      <section className={s.panel} aria-label="단어 채팅">
        <h2>단어 채팅</h2>
        <div ref={log} role="log" aria-label="채팅 내역" className={s.log}>
          {!open || !messages.length ? (
            <div className={s.empty}>
              <ChatIcon />
              {open ? '아래 단어를 골라 대화를 시작해 보세요' : '소문을 공개하고 있어요'}
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={s.message} data-mine={m.playerId === me.playerId}>
                <b>
                  {players.find((p) => p.playerId === m.playerId)?.nickname}
                  {m.playerId === me.playerId ? ' (나)' : ''}
                </b>
                <span>{m.text}</span>
              </div>
            ))
          )}
        </div>
        <div className={s.controls}>
          {send.isError && <div role="alert">{errorMessage(send.error)}</div>}
          {groups.map((group, i) => (
            <div
              key={i}
              className={s.group}
              role="group"
              aria-label={['기업', '참가자', '반응'][i]}
            >
              {group.map((word, k) => (
                <button
                  type="button"
                  key={k}
                  title={word}
                  disabled={disabled || words.length >= maxWords}
                  data-selected={words.includes(word)}
                  data-word={i === 2 ? word : undefined}
                  onClick={() => {
                    send.reset()
                    setWords([...words, word])
                  }}
                >
                  {word}
                </button>
              ))}
            </div>
          ))}
          <div className={s.compose}>
            <div className={s.input}>
              <div className={s.words} ref={draft}>
                {words.length ? (
                  words.map((word, i) => (
                    <button
                      aria-label={word + ' 삭제'}
                      key={i}
                      disabled={disabled}
                      onClick={() => {
                        send.reset()
                        setWords(words.filter((_, j) => i !== j))
                      }}
                    >
                      {word} ×
                    </button>
                  ))
                ) : (
                  <span>{me.isReady ? '채팅 종료' : '단어를 선택하세요'}</span>
                )}
              </div>
              {!!words.length && (
                <button
                  className={s.clear}
                  disabled={disabled}
                  onClick={() => {
                    send.reset()
                    setWords([])
                  }}
                >
                  비우기
                </button>
              )}
            </div>
            <button
              className={s.send}
              disabled={disabled || !words.length || cooling}
              onClick={() => send.mutate()}
            >
              보내기
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
