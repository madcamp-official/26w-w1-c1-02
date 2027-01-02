import { useEffect, useState } from 'react'

// The server owns the phase boundary. Fill gaps between polls without
// re-rendering the room between displayed seconds or after reaching zero.
export function useRoomClock(remaining: number, updated: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!remaining) return
    const deadline = updated + remaining * 1000
    let timer: number
    function tick() {
      const time = Date.now()
      if (time >= updated + 1000) setNow(time)
      const left = deadline - time
      if (left > 0) timer = window.setTimeout(tick, left % 1000 || 1000)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [remaining, updated])
  return Math.max(0, remaining - Math.floor(Math.max(0, now - updated) / 1000))
}
