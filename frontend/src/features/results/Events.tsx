import type { GameEvent } from '../../game/results'
import { percent } from '../../game/results'
import type { Company } from '../../game/market'
import type { Player } from '../../game/room'
import { Emphasis } from '../../shared/ui/Emphasis'
import s from './Results.module.css'

import { tone } from './tone'
export function Events({
  events,
  players,
  companies,
  me,
}: {
  events: (GameEvent & { falseText?: string })[]
  players: Player[]
  companies: Company[]
  me: number
}) {
  return (
    <div className={s.events} tabIndex={0} role="region" aria-label="발언 대조">
      <div className={s.columns}>
        <span>작성자</span>
        <span>실제 사건</span>
        <span>사건별 주가 영향</span>
      </div>
      {events.map((e) => {
        const name = players.find((p) => p.playerId === e.playerId)?.nickname ?? '참가자'
        return (
          <article key={e.playerId}>
            <div className={s.author}>
              <b title={name}>{name}</b>
              {e.playerId === me && <small>나</small>}
              <span className={e.isTrue ? s.down : s.up}>{e.isTrue ? '진실' : '거짓'}</span>
            </div>
            <div className={s.text}>
              <Emphasis text={e.trueText} />
              {!e.isTrue && e.falseText && (
                <p>
                  <b>공유한 소문</b> <Emphasis text={e.falseText} />
                </p>
              )}
            </div>
            <div className={s.effects}>
              {e.effects.map((effect) => (
                <span className={tone(effect.changeRate)} key={effect.companyId}>
                  {companies.find((c) => c.companyId === effect.companyId)?.name} (
                  {percent(effect.changeRate)})
                </span>
              ))}
            </div>
          </article>
        )
      })}
    </div>
  )
}
