import { createBrowserRouter, Navigate } from 'react-router'
import { SessionRoot } from './SessionRoot'
import { Home } from '../pages/Home'

export const createRouter = () =>
  createBrowserRouter([
    {
      path: '/',
      Component: SessionRoot,
      errorElement: (
        <p role="alert">
          화면을 불러오지 못했어요. <a href="/">홈으로</a>
        </p>
      ),
      children: [
        { index: true, Component: Home },
        {
          path: 'rooms/:code',
          lazy: async () => ({ Component: (await import('../pages/RoomLayout')).RoomLayout }),
          children: [{ path: 'review' }],
        },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ])
