import type { ReactNode } from 'react'
import exit from '../assets/exit.svg'
import styles from './Header.module.css'

export function Header({
  children,
  onExit,
  finished = false,
}: {
  children?: ReactNode
  onExit?: () => void
  finished?: boolean
}) {
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <img src="/brand.svg" alt="" />
        Stock Poker
      </div>
      {children}
      {finished ? (
        <span className={styles.finished}>최종 순위 · 6라운드 종료</span>
      ) : (
        onExit && (
          <button className={styles.exit} onClick={onExit}>
            <img src={exit} alt="" />
            나가기
          </button>
        )
      )}
    </header>
  )
}

export function StatusBar({
  round,
  seconds,
  asset,
  rank,
  trading,
}: {
  round: number
  seconds: number
  asset?: number
  rank?: number
  trading: boolean
}) {
  const clock = [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  return (
    <div className={styles.status} data-trading={trading}>
      <span className={styles.round}>{round} / 6 라운드</span>
      <span role="timer" aria-label="남은 시간" className={styles.clock} data-urgent={seconds <= 5}>
        {clock}
      </span>
      {asset !== undefined && (
        <span className={styles.assets}>
          내 총자산
          <strong data-rank={rank} title={rank ? `현재 ${rank}위` : undefined}>
            {asset.toLocaleString('ko-KR')}원
          </strong>
        </span>
      )}
    </div>
  )
}
