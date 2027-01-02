import { getRoundTitle } from '../../game/roundTitle'
import type { Playing } from '../../game/room'
import s from './RoundPaper.module.css'

export function RoundPaper({ round, roundTitle }: Pick<Playing, 'round' | 'roundTitle'>) {
  const title = getRoundTitle(round, roundTitle)
  return (
    <div className={s.paper}>
      <span>ROUND {String(round).padStart(2, '0')}</span>
      <strong data-long={Array.from(title).length > 12}>{title}</strong>
    </div>
  )
}
