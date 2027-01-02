import { Trading } from '../features/trading/Trading'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useBlocker, useNavigate, useOutletContext, useParams } from 'react-router'
import type { RoomSession } from '../app/SessionRoot'
import { roomQuery, screens, type Session } from '../game/room'
import { ApiError } from '../shared/api/request'
import { Header, StatusBar } from '../shared/ui/Header'
import { WaitingRoom } from '../features/lobby/WaitingRoom'
import { roomAction, errorMessage } from '../features/lobby/api'
import { Phase } from './Phase'
import { useRoomClock } from '../game/useRoomClock'
import styles from './RoomLayout.module.css'

const Preview =
  import.meta.env.DEV && import.meta.env.MODE === 'development'
    ? lazy(() => import('../mocks/Preview').then((m) => ({ default: m.Preview })))
    : null

export function RoomLayout() {
  const { session } = useOutletContext<RoomSession>()
  const { code } = useParams()
  if (!session || session.code !== code)
    return <Navigate to="/" replace state={{ expired: true }} />
  return <ConnectedRoom session={session} />
}

function ConnectedRoom({ session }: { session: Session }) {
  const query = roomQuery(session)
  const client = useQueryClient()
  const { data, error, dataUpdatedAt } = useQuery(query)
  const playing = data?.status === 'PLAYING' ? data : undefined
  const remaining = useRoomClock(playing?.remainingSeconds ?? 0, dataUpdatedAt)
  const missing = playing?.players
    .filter((p) => !p.isConnected && !p.hasLeft && !p.isBot)
    .map((p) => p.nickname)
  const phaseKey = playing && playing.round + '-' + playing.phase
  const previous = useRef({ phase: phaseKey, updated: dataUpdatedAt })
  const [intro, setIntro] = useState<string>()
  useEffect(() => {
    const last = previous.current
    previous.current = { phase: phaseKey, updated: dataUpdatedAt }
    if (
      phaseKey &&
      phaseKey !== last.phase &&
      last.updated &&
      dataUpdatedAt - last.updated < 3000 &&
      document.visibilityState === 'visible'
    )
      setIntro(phaseKey)
  }, [phaseKey, dataUpdatedAt])
  useEffect(() => {
    if (!intro) return
    const id = window.setTimeout(() => setIntro(undefined), 850)
    return () => clearTimeout(id)
  }, [intro])
  const navigate = useNavigate()
  const expired = error instanceof ApiError && [401, 403, 404].includes(error.status)
  const blocker = useBlocker(
    ({ nextLocation }) => !expired && nextLocation.pathname !== '/rooms/' + session.code,
  )
  const dialog = useRef<HTMLDialogElement>(null)
  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked) dialog.current?.showModal()
    else dialog.current?.close()
  }, [blocked])
  useEffect(() => {
    if (expired) {
      navigate('/', { replace: true, state: { expired: true } })
    }
  }, [expired, navigate])
  const start = useMutation({
    mutationFn: () => roomAction(session, 'start'),
    onSettled: () => client.invalidateQueries({ queryKey: query.queryKey }),
  })
  const leave = useMutation({
    mutationFn: () => roomAction(session, 'leave'),
    onSuccess: () => {
      if (blocker.state === 'blocked') blocker.proceed()
    },
  })
  function exit() {
    if (!leave.isPending && !start.isPending) navigate('/', { replace: true })
  }
  const players = data?.players.filter((p) => !p.hasLeft && !p.isBot) ?? []
  const host = players.some((p) => p.playerId === session.playerId && p.isHost)
  const screen = data?.status === 'PLAYING' ? data.phase : data?.status
  const waiting = screen === 'LOBBY' || (screen === 'FINISHED' && !data?.me)
  function cancel() {
    if (blocker.state === 'blocked' && !leave.isPending) {
      leave.reset()
      blocker.reset()
    }
  }
  return (
    <>
      <Header finished={screen === 'FINISHED' && !waiting} onExit={exit} />
      {error && (
        <p className={styles.notice} role="alert">
          연결을 확인하고 있어요. 잠시만 기다려 주세요.
        </p>
      )}
      {!data && !error && <p role="status">방에 연결하고 있어요.</p>}
      {data?.status === 'PLAYING' && (
        <StatusBar
          round={data.round}
          seconds={remaining}
          asset={data.me?.totalAsset}
          trading={data.phase === 'TRADE' && !data.me.tradeCount}
        />
      )}
      {!error && missing && missing.length > 0 && (
        <p className={styles.notice} role="status">
          {missing.join(', ')} 님의 연결이 끊겼어요.
        </p>
      )}
      {playing && intro === phaseKey && playing.phase !== 'RESULT' && (
        <div data-phase-intro="" className={styles.intro} aria-hidden="true">
          {screens[playing.phase]}
        </div>
      )}
      {data && screen && (
        <main>
          {waiting ? (
            <>
              <WaitingRoom
                session={session}
                players={players}
                seconds={data.roundSeconds}
                host={host}
                start={() => start.mutate()}
                pending={start.isPending || !!error || blocked}
              />
              {start.error && <p role="alert">{errorMessage(start.error)}</p>}
            </>
          ) : playing && (playing.phase === 'SHARE' || playing.phase === 'CHECK') ? (
            <Phase
              key={phaseKey}
              session={session}
              state={playing}
              locked={!!error || remaining === 0 || blocked}
            />
          ) : playing?.phase === 'TRADE' ? (
            <Trading
              key={phaseKey}
              state={playing}
              session={session}
              locked={!!error || remaining === 0 || blocked}
            />
          ) : (
            <div className={styles.center}>
              <h1>{screens[screen]}</h1>
              {screen === 'FINISHED' && <button onClick={exit}>로비로 돌아가기</button>}
            </div>
          )}
          {Preview && host && (
            <Suspense>
              <Preview session={session} screen={screen} />
            </Suspense>
          )}
        </main>
      )}
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-labelledby="leave-title"
        onCancel={(e) => {
          e.preventDefault()
          cancel()
        }}
      >
        <h2 id="leave-title">방에서 나갈까요?</h2>
        {host && players.length > 1 && <p>다음 참가자가 방장을 맡아요.</p>}
        {leave.error && <p role="alert">{errorMessage(leave.error)}</p>}
        <div>
          <button disabled={leave.isPending} onClick={cancel}>
            취소
          </button>
          <button disabled={leave.isPending || start.isPending} onClick={() => leave.mutate()}>
            나가기
          </button>
        </div>
      </dialog>
    </>
  )
}
