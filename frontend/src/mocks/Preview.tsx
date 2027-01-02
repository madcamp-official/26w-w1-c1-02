import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useOutletContext } from 'react-router'
import { useEffect, useState } from 'react'
import { roomQuery, screens, type RoomState, type Screen } from '../game/room'
import { selectScreen, session } from './browser'
import styles from './Preview.module.css'

function Lobby({ players }: { players: RoomState['players'] }) {
  const [copy, setCopy] = useState('코드 복사')
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(session.code)
      setCopy('복사 완료')
    } catch {
      setCopy('직접 복사해 주세요')
    }
  }
  return (
    <section className={styles.lobby}>
      <div className={styles.row}>
        <h1>대기실</h1>
        <p>프로젝트 폴라&emsp;·&emsp;2분 × 6라운드</p>
      </div>
      <div className={styles.table}>
        {['♠', '♥', '♦', '♣'].map((suit, i) => (
          <div key={suit} className={styles.seat}>
            {players[i] ? (
              <>
                <span>{suit}</span>
                {players[i].nickname}
                {i === 0 && (
                  <>
                    {' '}
                    (나)<small>방장</small>
                  </>
                )}
              </>
            ) : (
              '＋ 빈자리'
            )}
          </div>
        ))}
        <div className={styles.code}>
          방 코드<strong>{session.code}</strong>
          <button onClick={copyCode}>
            <svg
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.58"
              aria-hidden="true"
            >
              <rect x="7" y="7" width="10" height="11" rx="2" />
              <path d="M12 5V4Q12 2 10 2H5Q3 2 3 4V11Q3 13 5 13" />
            </svg>
            {copy}
          </button>
        </div>
      </div>
    </section>
  )
}

export function Preview() {
  const [showControls, setShowControls] = useState(true)
  useEffect(() => {
    function toggle(event: KeyboardEvent) {
      if (event.shiftKey && event.code === 'KeyD' && !event.repeat)
        setShowControls((visible) => !visible)
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  }, [])
  const data = useOutletContext<RoomState>()
  const client = useQueryClient()
  const navigate = useNavigate()
  const screen = data.status === 'PLAYING' ? data.phase : data.status
  function change(next: Screen) {
    selectScreen(next)
    void client.invalidateQueries({ queryKey: roomQuery(session).queryKey })
  }
  return (
    <main>
      {screen === 'LOBBY' ? (
        <>
          <Lobby players={data.players} />
          <div className={styles.footer}>
            참가자&emsp;{data.players.length} / 4
            <button onClick={() => change('SHARE')}>게임 시작</button>
          </div>
        </>
      ) : (
        <div className={styles.center}>
          <h1>{screens[screen]}</h1>
          {screen === 'FINISHED' && (
            <button onClick={() => navigate('/', { replace: true })}>로비로 돌아가기</button>
          )}
        </div>
      )}
      <select
        hidden={!showControls}
        title="Shift + D로 모의 화면 선택기 숨기기"
        className={styles.switcher}
        aria-label="모의 화면"
        value={screen}
        onChange={(e) => change(e.target.value as Screen)}
      >
        {Object.entries(screens).map(([value, name]) => (
          <option value={value} key={value}>
            모의 · {name}
          </option>
        ))}
      </select>
    </main>
  )
}
