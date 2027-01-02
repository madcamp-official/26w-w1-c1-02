import { useEffect, useState } from 'react'

// Only interpolate the displayed seconds. The server owns the phase boundary.
export function useRoomClock(remaining: number, updated: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!remaining) return
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [remaining, updated])
  return Math.max(0, remaining - Math.floor(Math.max(0, now - updated) / 1000))
}
