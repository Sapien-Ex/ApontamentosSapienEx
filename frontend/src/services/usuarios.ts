import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Usuario, UsuarioCreate, UsuarioUpdate } from '../types/api'

export const chaveUsuarios = ['usuarios'] as const

/** Só o ADMIN pode chamar estas rotas; para os outros, a API responde 403. */
export function useUsuarios() {
  return useQuery({
    queryKey: chaveUsuarios,
    queryFn: async () => (await api.get<Usuario[]>('/usuarios/')).data,
  })
}

export function useCriarUsuario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dados: UsuarioCreate) => (await api.post<Usuario>('/usuarios/', dados)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveUsuarios }),
  })
}

/** Serve para mudar o papel, desativar, reativar e redefinir a senha. */
export function useAtualizarUsuario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, dados }: { id: string; dados: UsuarioUpdate }) =>
      (await api.patch<Usuario>(`/usuarios/${id}`, dados)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveUsuarios }),
  })
}
