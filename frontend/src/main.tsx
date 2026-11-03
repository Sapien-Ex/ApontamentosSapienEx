import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ConfiguracaoAusente } from './components/ConfiguracaoAusente.tsx'
import { queryClient } from './lib/queryClient.ts'
import './styles/index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.VITE_API_URL ? (
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    ) : (
      <ConfiguracaoAusente />
    )}
  </StrictMode>,
)
