import type { Playing } from '../../game/room'
import { Emphasis } from '../../shared/ui/Emphasis'
import { playSound } from '../../shared/sound'
import s from './Chat.module.css'

export function Chat({ state }: { state: Playing }) {
  return (
    <section className={s.chat} aria-label="소문 단톡방">
      <div className={s.heading}>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <path
            fill="currentColor"
            d="M15 2C7 2 1 7 1 14c0 4 2 7 6 9l-2 5 8-3c9 1 16-4 16-11C29 7 23 2 15 2Z"
          />
          {[9, 15, 21].map((x) => (
            <circle key={x} cx={x} cy="14" r="1.5" fill="white" />
          ))}
        </svg>
        소문 단톡방 <small>{state.rumors.length}</small>
      </div>
      <ol
        className={state.phase === 'CHECK' ? s.arriving : undefined}
        tabIndex={0}
        aria-label="공유된 소문"
      >
        {state.rumors.map((rumor, index) => {
          const mine = rumor.playerId === state.me.playerId
          const name =
            state.players.find((p) => p.playerId === rumor.playerId)?.nickname ?? '참가자'
          return (
            <li
              style={{ animationDelay: index * 140 + 'ms' }}
              onAnimationStart={() => playSound('chat', 1 + index * 0.045)}
              key={rumor.playerId}
              data-mine={mine}
            >
              <span aria-hidden="true">{Array.from(name)[0]}</span>
              <b>
                {name}
                {mine ? ' (나)' : ''}
              </b>
              <p>
                <Emphasis text={rumor.text} />
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
