import { memo } from 'react'
import type { Playing } from '../../game/room'
import { Emphasis } from '../../shared/ui/Emphasis'
import { playSound } from '../../shared/sound'
import s from './Chat.module.css'

export const rumorDelay = 140
export const rumorDuration = 220

export function ChatIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path
        fill="currentColor"
        d="M15 2C7 2 1 7 1 14c0 4 2 7 6 9l-2 5 8-3c9 1 16-4 16-11C29 7 23 2 15 2Z"
      />
      {[9, 15, 21].map((x) => (
        <circle key={x} cx={x} cy="14" r="1.5" fill="white" />
      ))}
    </svg>
  )
}

type ChatProps = Pick<Playing, 'players' | 'rumors'> & { playerId: number; arriving?: boolean }
export const Chat = memo(function Chat({ players, rumors, playerId, arriving }: ChatProps) {
  return (
    <section className={s.chat} aria-label="소문 단톡방">
      <div className={s.heading}>
        <ChatIcon />
        소문 단톡방 <small>{rumors.length}</small>
      </div>
      <ol className={arriving ? s.arriving : undefined} tabIndex={0} aria-label="공유된 소문">
        {rumors.map((rumor, index) => {
          const mine = rumor.playerId === playerId
          const name = players.find((p) => p.playerId === rumor.playerId)?.nickname ?? '참가자'
          return (
            <li
              style={{
                animationDelay: index * rumorDelay + 'ms',
                animationDuration: rumorDuration + 'ms',
              }}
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
})
