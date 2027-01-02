import { useState } from 'react'
import type { Player, Session } from '../../game/room'
import styles from './WaitingRoom.module.css'
export function WaitingRoom({
  players,
  session,
  seconds,
  isPublic,
  host,
  start,
  pending,
}: {
  players: Player[]
  session: Session
  isPublic: boolean
  seconds: number
  host: boolean
  start: () => void
  pending: boolean
}) {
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
        <p>
          {isPublic ? '공개방' : '비밀방'}&emsp;·&emsp;{seconds === 120 ? '2분' : '30초'} × 6라운드
        </p>
      </div>
      <div className={styles.table}>
        {['♠', '♥', '♦', '♣'].map((suit, i) => (
          <div key={suit} data-empty={!players[i]} className={styles.seat}>
            {players[i] ? (
              <>
                <span>{suit}</span>
                <b title={players[i].nickname}>{players[i].nickname}</b>
                {players[i].playerId === session.playerId && <em>(나)</em>}
                {players[i].isHost && <small>방장</small>}
              </>
            ) : (
              '＋ 빈자리'
            )}
          </div>
        ))}
        <div className={styles.code}>
          방 코드<strong>{session.code}</strong>
          <button onClick={copyCode} data-copied={copy === '복사 완료'}>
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

      <div className={styles.footer}>
        참가자&emsp;{players.length} / 4
        {host ? (
          <button disabled={pending} onClick={start}>
            게임 시작
          </button>
        ) : (
          <p>방장이 게임을 시작하면 함께 입장해요.</p>
        )}
      </div>
    </section>
  )
}
