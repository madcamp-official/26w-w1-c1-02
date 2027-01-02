import { GameGuide } from '../features/lobby/guide/GameGuide'
import { RoundPaper } from '../features/share/RoundPaper'
import { Ranking } from '../features/results/Ranking'
import { RoundResult, Announcement } from '../features/results/RoundResult'
import { Review } from '../features/results/Review'
import { Trading } from '../features/trading/Trading'
import openingBell from '../features/trading/opening-bell.svg'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Navigate,
  useBlocker,
  useLocation,
  useMatch,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import type { RoomSession } from '../app/SessionRoot'
import { roomQuery, type Playing, type Session } from '../game/room'
import { ApiError } from '../shared/api/request'
import { Header, StatusBar } from '../shared/ui/Header'
import { WaitingRoom } from '../features/lobby/WaitingRoom'
import { roomAction, errorMessage } from '../features/lobby/api'
import { Phase } from './Phase'
import { useRoomClock } from '../game/useRoomClock'
import { spotlight } from '../game/results'
import { playSound, preloadGameSounds } from '../shared/sound'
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
  useEffect(preloadGameSounds, [])
  const query = roomQuery(session)
  const client = useQueryClient()
  const { data, error, dataUpdatedAt } = useQuery(query)
  const live = data?.status === 'PLAYING' ? data : undefined
  // The last share can advance the server immediately. Finish the throw locally
  // without delaying the request or interrupting room polling.
  const [throwing, setThrowing] = useState<Playing>()
  useEffect(() => {
    if (!throwing) return
    const id = window.setTimeout(() => setThrowing(undefined), 480)
    return () => clearTimeout(id)
  }, [throwing])
  const playing = live?.phase === 'CHECK' && throwing?.round === live.round ? throwing : live
  const remaining = useRoomClock(playing?.remainingSeconds ?? 0, dataUpdatedAt)
  const missing = playing?.players
    .filter((p) => !p.isConnected && !p.hasLeft && !p.isBot)
    .map((p) => p.nickname)
  const phaseKey = playing ? playing.round + '-' + playing.phase : data?.status
  const previous = useRef({ phase: phaseKey, updated: dataUpdatedAt })
  const [transition, setTransition] = useState<{ phase: string; news: boolean }>()
  const intro = transition?.phase
  const news = playing?.result?.breakingNews
  const hasNews = !!news
  const star = spotlight(playing?.result?.profits ?? [])
  const starSound = star && (star.profit > 0 ? 'stack' : 'withdraw')
  useLayoutEffect(() => {
    const last = previous.current
    previous.current = { phase: phaseKey, updated: dataUpdatedAt }
    if (
      phaseKey &&
      playing?.phase !== 'CHECK' &&
      phaseKey !== last.phase &&
      phaseKey !== 'LOBBY' &&
      last.updated &&
      dataUpdatedAt - last.updated < 3000 &&
      document.visibilityState === 'visible'
    ) {
      if (phaseKey === 'FINISHED') {
        playSound('crowd')
        return
      }
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      const showNews = playing?.phase === 'RESULT' && hasNews
      if ((playing?.phase === 'SHARE' || showNews) && reduced) void playSound('shutter')
      if (playing?.phase === 'TRADE') playSound('bell')
      if (playing?.phase === 'RESULT' && !showNews && (!starSound || reduced)) return
      setTransition({ phase: phaseKey, news: showNews })
    }
  }, [phaseKey, playing?.phase, hasNews, starSound, dataUpdatedAt])

  const fast = playing?.roundSeconds === 30
  const introMs = playing?.phase === 'SHARE' ? (fast ? 1150 : 1800) : 850
  const resultIntro = playing?.phase === 'RESULT' && intro === phaseKey
  useEffect(() => {
    if (!transition || transition.phase !== phaseKey) return
    // Keep the news and spotlight on separate timers so a state poll cannot replay either.
    if (transition.news) {
      const id = window.setTimeout(
        () => {
          const announce = starSound && !matchMedia('(prefers-reduced-motion: reduce)').matches
          setTransition(announce ? { phase: transition.phase, news: false } : undefined)
        },
        fast ? 1450 : 2400,
      )
      return () => clearTimeout(id)
    }
    if (resultIntro && starSound) playSound(starSound)
    const duration = resultIntro ? (fast && hasNews ? 1250 : 1800) : introMs
    const id = window.setTimeout(() => setTransition(undefined), duration)
    return () => clearTimeout(id)
  }, [transition, phaseKey, fast, introMs, resultIntro, starSound, hasNews])
  const navigate = useNavigate()
  const path = '/rooms/' + session.code
  const location = useLocation()
  const reviewing = !!useMatch('/rooms/:code/review')
  const [returned, setReturned] = useState(false)
  const finished = data?.status === 'FINISHED' && !!data.me
  useEffect(() => {
    if (data && !finished && reviewing) navigate(path, { replace: true })
  }, [data, finished, reviewing, navigate, path])
  useEffect(() => {
    if (!finished) setReturned(false)
    return () => {
      if (finished) client.removeQueries({ queryKey: ['review', session.code, session.playerId] })
    }
  }, [finished, client, session])
  const expired = error instanceof ApiError && [401, 403, 404].includes(error.status)
  const blocker = useBlocker(
    ({ nextLocation }) => !expired && ![path, path + '/review'].includes(nextLocation.pathname),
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
  const waiting = screen === 'LOBBY' || (screen === 'FINISHED' && (!data?.me || returned))
  // Short viewports may be scrolled to the previous screen's action button.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [phaseKey, reviewing, waiting])

  function cancel() {
    if (blocker.state === 'blocked' && !leave.isPending) {
      leave.reset()
      blocker.reset()
    }
  }
  return (
    <>
      <Header finished={finished && !waiting && !reviewing} onExit={reviewing ? undefined : exit}>
        {waiting && <GameGuide />}
      </Header>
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
          rank={data.me?.rank}
          trading={data.phase === 'TRADE'}
        />
      )}
      {!error && missing && missing.length > 0 && (
        <p className={styles.notice} role="status">
          {missing.join(', ')} 님의 연결이 끊겼어요.
        </p>
      )}
      {intro === phaseKey && (playing?.phase === 'SHARE' || playing?.phase === 'TRADE') && (
        <div
          data-phase-intro={playing.phase}
          className={styles.intro}
          style={{ animationDuration: introMs + 'ms' }}
          aria-hidden={playing.phase !== 'SHARE'}
        >
          {playing.phase === 'SHARE' ? (
            <RoundPaper
              round={playing.round}
              roundTitle={playing.roundTitle}
              roundSeconds={playing.roundSeconds}
            />
          ) : (
            <div className={styles.opening}>
              <img src={openingBell} alt="" width="240" height="180" />
              정규장 개장
            </div>
          )}
        </div>
      )}
      {playing &&
        resultIntro &&
        (transition?.news && news ? (
          <div data-phase-intro="NEWS" className={styles.intro} role="status">
            <RoundPaper
              round={playing.round}
              roundSeconds={playing.roundSeconds}
              roundTitle={[
                playing.companies.find((c) => c.companyId === news.companyId)?.name,
                news.text,
              ]
                .filter(Boolean)
                .join(', ')}
              breakingRate={news.changeRate}
            />
          </div>
        ) : (
          <Announcement state={playing} />
        ))}
      {data && screen && (
        <main>
          {waiting ? (
            <>
              <WaitingRoom
                session={session}
                players={players}
                seconds={data.roundSeconds}
                isPublic={data.isPublic}
                host={host}
                start={() => start.mutate()}
                pending={start.isPending || !!error || blocked}
              />
              {start.error && <p role="alert">{errorMessage(start.error)}</p>}
            </>
          ) : playing && (playing.phase === 'SHARE' || playing.phase === 'CHECK') ? (
            <Phase
              key={phaseKey}
              onThrow={() => {
                playSound('play')
                if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setThrowing(playing)
              }}
              session={session}
              state={playing}
              locked={!!error || remaining === 0 || blocked}
            />
          ) : playing?.phase === 'TRADE' ? (
            <Trading
              opening={intro === phaseKey}
              key={phaseKey}
              state={playing}
              session={session}
              locked={!!error || remaining === 0 || blocked}
            />
          ) : playing?.phase === 'RESULT' && !resultIntro ? (
            <RoundResult
              key={phaseKey}
              session={session}
              state={playing}
              locked={!!error || remaining === 0 || blocked}
            />
          ) : data.status === 'FINISHED' ? (
            reviewing ? (
              <Review
                state={data}
                session={session}
                back={() =>
                  location.state?.fromRanking ? navigate(-1) : navigate(path, { replace: true })
                }
              />
            ) : (
              <Ranking
                state={data}
                review={() => navigate(path + '/review', { state: { fromRanking: true } })}
                wait={() => setReturned(true)}
              />
            )
          ) : null}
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
