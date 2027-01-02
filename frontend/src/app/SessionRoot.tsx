import { Outlet } from 'react-router'
import { useState } from 'react'
import type { Session } from '../game/room'
export type RoomSession = { session?: Session; setSession: (value?: Session) => void }
export function SessionRoot() {
  const [session, setSession] = useState<Session>()
  return <Outlet context={{ session, setSession } satisfies RoomSession} />
}
