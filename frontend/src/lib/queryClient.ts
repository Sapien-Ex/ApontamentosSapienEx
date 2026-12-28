import { QueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { assinarSessao } from './sessao'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Erro 4xx não melhora tentando de novo; falha de rede ou 5xx tenta mais uma vez.
      retry: (falhas, erro) => {
        if (isAxiosError(erro) && erro.response && erro.response.status < 500) {
          return false
        }
        return falhas < 1
      },
    },
  },
})

// Entrou ou saiu alguém: apaga os dados em memória, para uma pessoa não ver os da anterior.
assinarSessao(() => queryClient.clear())
