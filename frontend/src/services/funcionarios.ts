import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Funcionario, FuncionarioCreate, FuncionarioUpdate } from '../types/api'
import { chaveUsuarios } from './usuarios'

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

// A lista de usuários mostra o nome do funcionário e muda quando ele é desativado.
function useInvalidarFuncionariosEUsuarios() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chaveFuncionarios }),
      queryClient.invalidateQueries({ queryKey: chaveUsuarios }),
    ])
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
  const invalidar = useInvalidarFuncionariosEUsuarios()
  return useMutation({
    mutationFn: async ({ id, dados }: { id: string; dados: FuncionarioUpdate }) =>
      (await api.patch<Funcionario>(`/funcionarios/${id}`, dados)).data,
    onSuccess: invalidar,
  })
}

/** Só o funcionário volta; o acesso dele é reativado à parte, na tela Usuários. */
export function useReativarFuncionario() {
  const invalidar = useInvalidarFuncionariosEUsuarios()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<Funcionario>(`/funcionarios/${id}/reativar`)).data,
    onSuccess: invalidar,
  })
}

/** DELETE no backend só desativa (ativo = false) o funcionário e o acesso dele; os registros continuam existindo. */
export function useDesativarFuncionario() {
  const invalidar = useInvalidarFuncionariosEUsuarios()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete<Funcionario>(`/funcionarios/${id}`)).data,
    onSuccess: invalidar,
  })
}
