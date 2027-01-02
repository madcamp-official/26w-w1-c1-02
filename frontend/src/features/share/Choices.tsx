import { memo } from 'react'
import type { Clue } from '../../game/room'
import { Emphasis } from '../../shared/ui/Emphasis'
import { playSound } from '../../shared/sound'
import s from './Choices.module.css'

type Props = {
  clue: Clue
  choice: boolean | null
  onSelect: (value: boolean) => void
  locked: boolean
  played: boolean
}
export const Choices = memo(function Choices({ clue, choice, onSelect, locked, played }: Props) {
  return (
    <fieldset
      className={s.choices}
      data-reveal={clue.sharedIsTrue === null}
      data-played={played}
      disabled={locked}
      aria-label="공유할 정보"
    >
      {[true, false].map((truth) => {
        const card = clue[truth ? 'true' : 'false']
        const selected = truth === choice
        const label = truth ? '진실' : '거짓'
        const number = card.title.match(/^[\d,.]+/)
        return (
          <label key={label} className={s.card} data-selected={selected}>
            <span
              className={s.faces}
              onAnimationStart={truth ? () => playSound('flip') : undefined}
            >
              <span className={s.back} aria-hidden="true" />
              <span className={s.front}>
                <input
                  type="radio"
                  name="clue"
                  aria-label={label}
                  checked={selected}
                  onChange={() => {
                    onSelect(truth)
                    playSound('select')
                  }}
                />
                <span className={s.head}>
                  {label}
                  <span>
                    {selected && '선택됨'}
                    <i aria-hidden="true">{selected && '✓'}</i>
                  </span>
                </span>
                <span className={s.title}>
                  {number ? (
                    <>
                      <b>{number[0]}</b>
                      {card.title.slice(number[0].length)}
                    </>
                  ) : (
                    card.title
                  )}
                </span>
                <span className={s.subtitle}>{card.subtitle}</span>
                <span className={s.body}>
                  <Emphasis text={card.text} />
                </span>
              </span>
            </span>
          </label>
        )
      })}
    </fieldset>
  )
})
