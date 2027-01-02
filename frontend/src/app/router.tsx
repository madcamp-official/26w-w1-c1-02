import { createBrowserRouter, Navigate } from 'react-router'
import type { ReactNode } from 'react'
import type { Session } from '../game/room'
import { RoomLayout } from '../pages/RoomLayout'
import { Home } from '../pages/Home'
export function createRouter(preview?: { session: Session; view: ReactNode }) {
  return createBrowserRouter([
    {
      path: '/',
      errorElement: (
        <p role="alert">
          화면을 불러오지 못했어요. <a href="/">홈으로</a>
        </p>
      ),
      children: [
        { index: true, element: <Home demo={preview?.session} /> },
        {
          path: 'rooms/:code',
          element: <RoomLayout session={preview?.session} />,
          children: [
            { index: true, element: preview?.view },
            { path: 'review', element: <Navigate to=".." replace /> },
          ],
        },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ])
}
