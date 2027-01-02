import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom'
import { createRouter } from './app/router'
import './shared/styles/base.css'

async function start() {
  if (import.meta.env.DEV && import.meta.env.MODE === 'development') {
    const { worker, session, selectScreen } = await import('./mocks/browser')
    const { Preview } = await import('./mocks/Preview')
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
    const router = createRouter({ session, view: <Preview /> })
    router.subscribe(({ location }) => {
      if (location.pathname === '/') selectScreen('LOBBY')
    })
    return router
  }
  return createRouter()
}
const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
const root = createRoot(document.getElementById('root')!)
start()
  .then((router) => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    )
  })
  .catch((error) => {
    console.error(error)
    root.render(<p role="alert">앱을 시작하지 못했어요. 페이지를 새로고침해 주세요.</p>)
  })
