import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom'
import { createRouter } from './app/router'
import { listenForAudio } from './shared/sound'
import './shared/styles/base.css'

listenForAudio()
const router = createRouter()
const client = new QueryClient({
  defaultOptions: { mutations: { retry: false, networkMode: 'always' } },
})
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
