import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { iniciarSessao } from '../lib/sessao'
import type { TrocaDeSenha, Usuario } from '../types/api'

export function useEntrar() {
  return useMutation({
    mutationFn: async ({ email, senha }: { email: string; senha: string }) => {
      // Formulário, e não JSON: é o formato que a rota de login recebe (padrão OAuth2).
      const formulario = new URLSearchParams({ username: email, password: senha })
      return (await api.post<{ access_token: string }>('/auth/login', formulario)).data.access_token
    },
    onSuccess: iniciarSessao,
  })
}

/** Quem é o dono do token. Também confere, ao abrir a página, se o token guardado ainda vale. */
export function useEu() {
  return useQuery({
    queryKey: ['auth', 'eu'],
    queryFn: async () => (await api.get<Usuario>('/auth/eu')).data,
  })
}

export function useTrocarSenha() {
  return useMutation({
    mutationFn: async (dados: TrocaDeSenha) => {
      await api.post('/auth/trocar-senha', dados)
    },
  })
}
