import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Funcionario, FuncionarioCreate, FuncionarioUpdate } from '../types/api'

export const chaveFuncionarios = ['funcionarios'] as const

/**
 * Lista todos os funcionários, ativos e inativos, e o filtro fica na tela.
 * A tela de apontamentos precisa da lista completa para mostrar o nome de quem já foi desativado.
 */
export function useFuncionarios() {
  return useQuery({
    queryKey: chaveFuncionarios,
    queryFn: async () => (await api.get<Funcionario[]>('/funcionarios/')).data,
  })
}

export function useCriarFuncionario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dados: FuncionarioCreate) =>
      (await api.post<Funcionario>('/funcionarios/', dados)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFuncionarios }),
  })
}

export function useAtualizarFuncionario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, dados }: { id: string; dados: FuncionarioUpdate }) =>
      (await api.patch<Funcionario>(`/funcionarios/${id}`, dados)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFuncionarios }),
  })
}

/** DELETE no backend só desativa (ativo = false); o registro continua existindo. */
export function useDesativarFuncionario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete<Funcionario>(`/funcionarios/${id}`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFuncionarios }),
  })
}
