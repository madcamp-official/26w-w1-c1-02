import { percent } from '../../game/results'
import { getRoundTitle } from '../../game/roundTitle'
import type { Playing } from '../../game/room'
import { playSound } from '../../shared/sound'
import s from './RoundPaper.module.css'

type Props = Pick<Playing, 'round' | 'roundTitle' | 'roundSeconds'> & { breakingRate?: number }

export function RoundPaper({ round, roundTitle, roundSeconds, breakingRate }: Props) {
  const title = getRoundTitle(round, roundTitle)
  const spinMs = roundSeconds === 120 ? 600 : 340
  return (
    <div
      className={s.paper}
      data-breaking={breakingRate !== undefined || undefined}
      style={{ animationDuration: spinMs + 'ms' }}
      onAnimationStart={(event) => {
        // The first shutter snap peaks 360 ms into the recording.
        const elapsed = Number(event.currentTarget.getAnimations()[0]?.currentTime ?? 0)
        void playSound('shutter', 1, spinMs - elapsed - 360)
      }}
    >
      {breakingRate === undefined ? (
        <span>ROUND {String(round).padStart(2, '0')}</span>
      ) : (
        <>
          <b className={s.flash}>속보!</b>
          <span className={s.rate} data-gain={breakingRate > 0}>
            {percent(breakingRate, 0)}
          </span>
        </>
      )}
      <strong data-long={Array.from(title).length > 12}>{title}</strong>
    </div>
  )
}
