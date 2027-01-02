import { GameGuide } from '../features/lobby/guide/GameGuide'
import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import type { RoomSession } from '../app/SessionRoot'
import { enterRoom, errorMessage } from '../features/lobby/api'
import { GamePreview } from '../features/lobby/GamePreview'
import { Header } from '../shared/ui/Header'
import styles from './Home.module.css'

export function Home() {
  const { setSession } = useOutletContext<RoomSession>()
  useEffect(() => {
    setSession(undefined)
  }, [setSession])
  const navigate = useNavigate()
  const { state } = useLocation()
  const [joining, setJoining] = useState(false)
  const [nickname, setNickname] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState(
    state?.expired ? '참가 정보가 없어요. 방에 다시 입장해 주세요.' : '',
  )
  const entry = useMutation({
    mutationFn: enterRoom,
    onSuccess: (session) => {
      setSession(session)
      return navigate('/rooms/' + session.code)
    },
    onError: (e) => setError(errorMessage(e)),
  })
  const matching = entry.isPending && 'quick' in entry.variables && entry.variables.quick
  function enter(quick = false) {
    if (entry.isPending) return
    const name = nickname.trim()
    if (!name || Array.from(name).length > 10) return setError('닉네임을 1~10자로 입력해 주세요.')
    if (joining && !/^[A-Z0-9]{6}$/.test(code))
      return setError('영문과 숫자로 된 방 코드 6자리를 입력해 주세요.')
    setError('')
    entry.mutate(joining ? { nickname: name, code } : { nickname: name, quick })
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    enter()
  }
  return (
    <>
      <Header>
        <GameGuide />
      </Header>
      <main className={styles.home}>
        <div className={styles.intro}>
          <h1>속이고, 읽고, 투자하세요</h1>
          <p>
            6라운드 동안 <br />
            가장 많은 자산을 모아보세요!
          </p>
        </div>
        <div className={styles.panels}>
          <GamePreview />
          <form onSubmit={submit} className={styles.entry} onChange={() => setError('')}>
            <fieldset disabled={entry.isPending}>
              <div className={styles.tabs} role="group" aria-label="입장 방식">
                {['새 게임', '참가하기'].map((label, i) => (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={joining === Boolean(i)}
                    onClick={() => {
                      setJoining(Boolean(i))
                      setError('')
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>
                닉네임
                <input
                  placeholder="닉네임 입력 (최대 10자)"
                  autoComplete="nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
              </label>
              {joining ? (
                <label>
                  방 코드
                  <input
                    value={code}
                    placeholder="방 코드 6자리"
                    autoComplete="off"
                    onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
                  />
                </label>
              ) : (
                <button type="button" className={styles.quick} onClick={() => enter(true)}>
                  {matching ? '매칭 중…' : '빠른 참가'}
                </button>
              )}
              <button className={styles.submit} type="submit">
                {entry.isPending && !matching
                  ? '입장 중…'
                  : joining
                    ? '코드로 참가하기'
                    : '비밀방 만들기'}
              </button>
              {error && <p role="alert">{error}</p>}
            </fieldset>
          </form>
        </div>
      </main>
    </>
  )
}
