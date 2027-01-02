import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { screens, roomQuery, type Session, type Screen } from '../game/room'
import { request } from '../shared/api/request'
import styles from './Preview.module.css'
export function Preview({ session, screen }: { session: Session; screen: Screen }) {
  const [showControls, setShowControls] = useState(false)
  useEffect(() => {
    function toggle(event: KeyboardEvent) {
      if (event.shiftKey && event.code === 'KeyD' && !event.repeat)
        setShowControls((visible) => !visible)
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  }, [])

  const client = useQueryClient()
  async function change(next: Screen) {
    await request('rooms/' + session.code + '/preview?screen=' + next, {
      method: 'POST',
      token: session.token,
    })
    await client.invalidateQueries({ queryKey: roomQuery(session).queryKey })
  }
  return (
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
  )
}
