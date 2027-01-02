import s from './Results.module.css'
export function tone(value: number) {
  return value > 0 ? s.up : value < 0 ? s.down : ''
}
